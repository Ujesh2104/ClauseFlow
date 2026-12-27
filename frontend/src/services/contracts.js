import { MOCK_CONTRACTS } from '../data/mockContracts'
import { getCurrentUser, isDemoSession } from './auth'
import { can, canSeeAllContracts, getActiveDemoRole } from './roles'
import { computeRiskAnalysisFromText } from '../utils/clauseRiskAnalyzer'

export {
  getContractSummary,
  getContractRiskAnalysis,
  getContractRedlines,
} from './ai'

const API_BASE_URL = 'http://localhost:8080'
const STATUS_OVERRIDES_KEY = 'clauseflow_contract_status_overrides'
const DEMO_CREATED_KEY = 'clauseflow_demo_created_contracts'

// Module-level cache & in-flight deduplication so mount/StrictMode/navigation never spam GET /api/contracts
let cachedContracts = null
let cachedSessionKey = null
let inFlightContractsPromise = null
let inFlightSessionKey = null

function getSessionCacheKey() {
  const user = getCurrentUser()
  const mode = isDemoSession() ? 'demo' : 'real'
  return `${mode}:${user?.id || ''}:${user?.email || 'anon'}`
}

export function invalidateContractsCache() {
  cachedContracts = null
  cachedSessionKey = null
  inFlightContractsPromise = null
  inFlightSessionKey = null
}

export function updateCachedContractRiskScore(contractId, riskScore, highRiskClauses) {
  if (!Array.isArray(cachedContracts)) return
  cachedContracts = cachedContracts.map((item) =>
    String(item.id) === String(contractId)
      ? {
          ...item,
          riskScore: Number.isFinite(Number(riskScore)) ? Number(riskScore) : item.riskScore,
          highRiskClauses:
            Number.isFinite(Number(highRiskClauses)) ? Number(highRiskClauses) : item.highRiskClauses,
        }
      : item
  )
}

if (typeof window !== 'undefined') {
  window.addEventListener('clauseflow:auth-changed', invalidateContractsCache)
}

function withAbortSignal(promise, signal) {
  if (!signal) return promise
  if (signal.aborted) {
    return Promise.reject(new DOMException('The operation was aborted.', 'AbortError'))
  }
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      reject(new DOMException('The operation was aborted.', 'AbortError'))
    }
    signal.addEventListener('abort', onAbort, { once: true })
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort)
        resolve(value)
      },
      (err) => {
        signal.removeEventListener('abort', onAbort)
        reject(err)
      }
    )
  })
}

const BACKEND_STATUS_TO_UI = {
  DRAFT: 'Draft',
  PENDING_REVIEW: 'In Review',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  EXECUTED: 'Executed',
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function normalizeStatus(status) {
  if (!status) return 'Draft'
  if (BACKEND_STATUS_TO_UI[status]) return BACKEND_STATUS_TO_UI[status]
  return status === 'Signed' ? 'Executed' : status
}

function inferCategory(title = '') {
  const lower = String(title).toLowerCase()
  if (/\bnda\b|non-disclosure/.test(lower)) return 'NDA'
  if (/\bsow\b|statement of work|consulting|implementation/.test(lower)) return 'SOW'
  if (/template/.test(lower)) return 'Template'
  return 'MSA'
}

function computeRiskScore(rawStatus) {
  switch (rawStatus) {
    case 'REJECTED':
      return 78
    case 'PENDING_REVIEW':
      return 52
    case 'DRAFT':
      return 45
    case 'APPROVED':
      return 22
    case 'EXECUTED':
      return 15
    default:
      return 35
  }
}

function formatDealValue(dealValue) {
  if (dealValue === null || dealValue === undefined || dealValue === '') return '—'
  const num = Number(dealValue)
  if (!Number.isFinite(num)) return String(dealValue)
  return `$${num.toLocaleString('en-US')}`
}

function buildSummaryPreview(content = '') {
  const clean = String(content).replace(/\s+/g, ' ').trim()
  if (!clean) return 'No contract text provided.'
  return clean.length > 220 ? `${clean.slice(0, 220).trim()}...` : clean
}

function formatSizeFromContent(content = '') {
  const bytes = new TextEncoder().encode(String(content)).length
  if (bytes < 1024) return `${Math.max(1, bytes)} B`
  return `${Math.max(1, Math.ceil(bytes / 1024))} KB`
}

// --- Demo Mode localStorage helpers ---
function readStatusOverrides() {
  try {
    const raw = localStorage.getItem(STATUS_OVERRIDES_KEY)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function writeStatusOverrides(overrides) {
  try {
    localStorage.setItem(STATUS_OVERRIDES_KEY, JSON.stringify(overrides))
  } catch {
    // Ignore storage errors
  }
}

function readDemoCreatedContracts() {
  try {
    const raw = localStorage.getItem(DEMO_CREATED_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeDemoCreatedContracts(list) {
  try {
    localStorage.setItem(DEMO_CREATED_KEY, JSON.stringify(list))
  } catch {
    // Ignore storage errors
  }
}

function applyOverrides(contract, overrides) {
  const override = overrides[contract.id]
  const rawStatus = override?.status || contract.status
  return {
    ...contract,
    status: normalizeStatus(rawStatus),
    expiryDate: override?.expiryDate || contract.expiryDate,
    renewalDate: override?.expiryDate || contract.renewalDate,
    lastUpdated: override?.lastUpdated || contract.lastUpdated,
  }
}

function isVisibleToUser(contract, user) {
  if (!contract || !user) return false
  if (canSeeAllContracts(user.role)) return true
  const ownerEmail = String(contract.createdBy || '').trim().toLowerCase()
  const userEmail = String(user.email || '').trim().toLowerCase()
  return Boolean(ownerEmail && userEmail && ownerEmail === userEmail)
}

function getAllDemoContractsRaw() {
  return [...readDemoCreatedContracts(), ...MOCK_CONTRACTS]
}

// --- Real Mode backend mapping & fetch ---
export function mapBackendContract(dto) {
  const title = dto.title || 'Untitled Contract'
  const category = inferCategory(title)
  const rawStatus = dto.status || 'DRAFT'
  const uiStatus = normalizeStatus(rawStatus)
  const lastUpdated =
    (dto.updatedAt || dto.createdAt || '').slice(0, 10) ||
    new Date().toISOString().slice(0, 10)

  const contentAnalysis =
    dto.content && String(dto.content).trim()
      ? computeRiskAnalysisFromText(dto.content, dto.id)
      : null

  return {
    id: dto.id,
    parentId: null,
    name: title,
    title,
    counterparty: dto.clientName || 'Unknown Counterparty',
    clientName: dto.clientName || 'Unknown Counterparty',
    content: dto.content || '',
    summary: buildSummaryPreview(dto.content),
    type: category,
    category,
    status: uiStatus,
    rawStatus,
    riskScore: contentAnalysis ? contentAnalysis.overallRiskScore : computeRiskScore(rawStatus),
    pendingRedlines: rawStatus === 'REJECTED' || rawStatus === 'PENDING_REVIEW' ? 1 : 0,
    highRiskClauses: contentAnalysis ? contentAnalysis.highRiskCount : rawStatus === 'REJECTED' ? 1 : 0,
    value: formatDealValue(dto.dealValue),
    dealValue: dto.dealValue ?? null,
    crmDealId: dto.crmDealId ?? null,
    crmSource: dto.crmSource ?? null,
    size: formatSizeFromContent(dto.content),
    fileType: 'PDF',
    owner: dto.createdByEmail || 'Unknown',
    createdBy: dto.createdByEmail || '',
    reviewedBy: dto.reviewedByEmail || null,
    reviewComment: dto.reviewComment || null,
    effectiveDate: (dto.createdAt || '').slice(0, 10) || lastUpdated,
    renewalDate: dto.renewalDate || '',
    expiryDate: dto.expiryDate || dto.renewalDate || '',
    lastUpdated,
    createdAt: dto.createdAt || '',
    updatedAt: dto.updatedAt || '',
  }
}

async function fetchBackendJson(path, options = {}) {
  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      credentials: 'include',
      ...options,
    })
  } catch {
    throw new Error(
      'Cannot reach the ClauseFlow backend at http://localhost:8080. Please ensure Spring Boot is running.'
    )
  }

  if (!response.ok) {
    let detail = ''
    try {
      const contentType = response.headers.get('content-type') || ''
      if (contentType.includes('application/json')) {
        const body = await response.json()
        detail = body?.message || body?.detail || ''
      } else {
        detail = (await response.text()).trim()
      }
    } catch {
      // Ignore parse failures on error body
    }

    if (response.status === 401) {
      throw new Error(
        detail || 'Authentication required (401). Please sign in to load contracts from the backend.'
      )
    }
    if (response.status === 403) {
      throw new Error(
        detail || 'Access denied (403). Your account does not have permission to access this resource.'
      )
    }
    if (response.status === 404) {
      throw new Error(detail || 'Requested contract was not found (404).')
    }
    throw new Error(detail || `Backend request failed (${response.status}).`)
  }

  if (response.status === 204) return null
  return response.json()
}

export async function getContracts(options = {}) {
  const { force = false, signal } = options
  const sessionKey = getSessionCacheKey()

  if (cachedSessionKey !== sessionKey) {
    invalidateContractsCache()
  }

  if (!force && cachedContracts && cachedSessionKey === sessionKey) {
    return withAbortSignal(Promise.resolve(cachedContracts), signal)
  }

  if (!force && inFlightContractsPromise && inFlightSessionKey === sessionKey) {
    return withAbortSignal(inFlightContractsPromise, signal)
  }

  const requestPromise = (async () => {
    if (isDemoSession()) {
      await delay(120)
      const user = getCurrentUser()
      const overrides = readStatusOverrides()
      const list = getAllDemoContractsRaw()
        .filter((contract) => isVisibleToUser(contract, user))
        .map((contract) => applyOverrides(contract, overrides))
      cachedContracts = list
      cachedSessionKey = sessionKey
      return list
    }

    const data = await fetchBackendJson('/api/contracts', { method: 'GET' })
    const list = Array.isArray(data) ? data.map(mapBackendContract) : []
    cachedContracts = list
    cachedSessionKey = sessionKey
    return list
  })().finally(() => {
    if (inFlightContractsPromise === requestPromise) {
      inFlightContractsPromise = null
      inFlightSessionKey = null
    }
  })

  inFlightContractsPromise = requestPromise
  inFlightSessionKey = sessionKey
  return withAbortSignal(requestPromise, signal)
}

export async function getContractById(id) {
  if (id === null || id === undefined || String(id).trim() === '') return null

  if (isDemoSession()) {
    await delay(80)
    const user = getCurrentUser()
    const found = getAllDemoContractsRaw().find((contract) => contract.id === id)
    if (!found || !isVisibleToUser(found, user)) return null
    const overrides = readStatusOverrides()
    return applyOverrides(found, overrides)
  }

  const dto = await fetchBackendJson(`/api/contracts/${encodeURIComponent(id)}`, {
    method: 'GET',
  })
  return dto ? mapBackendContract(dto) : null
}

export async function createContract({
  title,
  clientName,
  category = 'MSA',
  status = 'Draft',
  renewalDate = '',
  expiryDate = '',
  paymentTerms = '',
  dealValue = '',
  content = '',
}) {
  const cleanTitle = String(title || '').trim()
  const cleanClient = String(clientName || '').trim()
  const cleanPayment = String(paymentTerms || '').trim()
  let cleanContent = String(content || '').trim()

  if (!cleanTitle) throw new Error('Contract title is required.')
  if (!cleanClient) throw new Error('Counterparty / client name is required.')
  if (!cleanContent) throw new Error('Contract content or clauses text is required.')

  if (cleanPayment && !cleanContent.toLowerCase().includes(cleanPayment.toLowerCase())) {
    cleanContent = `${cleanContent}\n\nPayment Terms: ${cleanPayment}`
  }

  const parsedDealValue =
    dealValue !== '' && dealValue !== null && dealValue !== undefined
      ? Number(dealValue)
      : null
  if (parsedDealValue !== null && (!Number.isFinite(parsedDealValue) || parsedDealValue < 0)) {
    throw new Error('Deal value must be a valid non-negative number.')
  }

  if (isDemoSession()) {
    await delay(120)
    const user = getCurrentUser()
    const today = new Date().toISOString().slice(0, 10)
    const normalizedType = ['MSA', 'NDA', 'SOW', 'Template'].includes(category) ? category : 'MSA'
    const normalizedUiStatus = status === 'In Review' ? 'In Review' : 'Draft'
    const newDemoContract = {
      id: `demo-${Date.now()}`,
      parentId: null,
      name: cleanTitle,
      title: cleanTitle,
      counterparty: cleanClient,
      clientName: cleanClient,
      content: cleanContent,
      type: normalizedType,
      category: normalizedType,
      status: normalizedUiStatus,
      riskScore: normalizedUiStatus === 'In Review' ? 52 : 40,
      pendingRedlines: normalizedUiStatus === 'In Review' ? 1 : 0,
      highRiskClauses: 0,
      value: formatDealValue(parsedDealValue),
      dealValue: parsedDealValue,
      size: formatSizeFromContent(cleanContent),
      fileType: 'PDF',
      owner: user?.name || user?.email || 'You',
      createdBy: user?.email || '',
      effectiveDate: today,
      expiryDate: expiryDate || renewalDate || today,
      renewalDate: renewalDate || expiryDate || today,
      lastUpdated: today,
      summary: buildSummaryPreview(cleanContent),
    }

    const existing = readDemoCreatedContracts()
    writeDemoCreatedContracts([newDemoContract, ...existing])
    invalidateContractsCache()
    return newDemoContract
  }

  const payload = {
    title: cleanTitle,
    clientName: cleanClient,
    content: cleanContent,
    renewalDate: renewalDate || null,
    expiryDate: expiryDate || null,
    dealValue: parsedDealValue,
  }

  let created = await fetchBackendJson('/api/contracts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })

  if (status === 'In Review' && created?.id) {
    created = await fetchBackendJson(`/api/contracts/${encodeURIComponent(created.id)}/submit`, {
      method: 'POST',
    })
  }

  invalidateContractsCache()
  return mapBackendContract(created)
}

export async function updateContractStatus(id, nextStatus, comment = '') {
  if (isDemoSession()) {
    await delay(100)
    const user = getCurrentUser()
    const found = getAllDemoContractsRaw().find((contract) => String(contract.id) === String(id))
    if (!found || !isVisibleToUser(found, user)) {
      throw new Error('Contract not found.')
    }
    const normalized = normalizeStatus(nextStatus)
    const today = new Date().toISOString().slice(0, 10)
    const overrides = readStatusOverrides()
    overrides[id] = {
      ...(overrides[id] || {}),
      status: normalized,
      lastUpdated: today,
    }
    writeStatusOverrides(overrides)
    invalidateContractsCache()
    return applyOverrides(found, overrides)
  }

  const normalized = normalizeStatus(nextStatus)
  if (normalized === 'In Review') {
    const updated = await fetchBackendJson(`/api/contracts/${encodeURIComponent(id)}/submit`, {
      method: 'POST',
    })
    invalidateContractsCache()
    return mapBackendContract(updated)
  }

  if (normalized === 'Approved' || normalized === 'Rejected' || normalized === 'Draft') {
    const decision = normalized === 'Approved' ? 'APPROVED' : 'REJECTED'
    const updated = await fetchBackendJson(`/api/contracts/${encodeURIComponent(id)}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision, comment: String(comment || '').trim() }),
    })
    invalidateContractsCache()
    return mapBackendContract(updated)
  }

  if (normalized === 'Executed') {
    const updated = await fetchBackendJson(`/api/contracts/${encodeURIComponent(id)}/execute`, {
      method: 'POST',
    })
    invalidateContractsCache()
    return mapBackendContract(updated)
  }

  return getContractById(id)
}

export async function updateContractExpiry(id, nextExpiryDate) {
  const actorRole = getActiveDemoRole()
  if (!can(actorRole, 'renew')) {
    throw new Error('You do not have permission to renew contracts.')
  }
  if (!nextExpiryDate || !/^\d{4}-\d{2}-\d{2}$/.test(nextExpiryDate)) {
    throw new Error('Please choose a valid expiry date.')
  }

  if (isDemoSession()) {
    await delay(120)
    const user = getCurrentUser()
    const found = getAllDemoContractsRaw().find((contract) => contract.id === id)
    if (!found || !isVisibleToUser(found, user)) {
      throw new Error('Contract not found.')
    }
    const currentExpiry = readStatusOverrides()[id]?.expiryDate || found.expiryDate
    if (currentExpiry && nextExpiryDate <= currentExpiry) {
      throw new Error(`New expiry date must be later than ${currentExpiry}.`)
    }
    const today = new Date().toISOString().slice(0, 10)
    const overrides = readStatusOverrides()
    overrides[id] = {
      ...(overrides[id] || {}),
      expiryDate: nextExpiryDate,
      lastUpdated: today,
    }
    writeStatusOverrides(overrides)
    invalidateContractsCache()
    return applyOverrides(found, overrides)
  }

  const updated = await fetchBackendJson(`/api/contracts/${encodeURIComponent(id)}/renew`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      renewalDate: nextExpiryDate,
      expiryDate: nextExpiryDate,
    }),
  })
  invalidateContractsCache()
  return mapBackendContract(updated)
}

export function computeContractStats(contracts = []) {
  return contracts.reduce(
    (acc, contract) => {
      acc.activeContracts += 1
      acc.pendingRedlines += contract.pendingRedlines || 0
      acc.highRiskClauses += contract.highRiskClauses || 0
      const status = normalizeStatus(contract.status)
      if (status === 'Executed' || status === 'Approved') acc.signedCount += 1
      if (status === 'In Review') acc.inReviewCount += 1
      return acc
    },
    {
      activeContracts: 0,
      pendingRedlines: 0,
      highRiskClauses: 0,
      signedCount: 0,
      inReviewCount: 0,
    }
  )
}

export function computeFolderCounts(contracts = []) {
  return contracts.reduce(
    (acc, contract) => {
      const cat = contract.category
      if (cat === 'MSA') acc.MSA += 1
      else if (cat === 'NDA') acc.NDA += 1
      else if (cat === 'SOW') acc.SOW += 1
      else if (cat === 'Template') acc.Template += 1
      return acc
    },
    { MSA: 0, NDA: 0, SOW: 0, Template: 0 }
  )
}
