import { MOCK_VERSIONS } from '../data/mockVersions'
import { isDemoSession } from './auth'
import {
  getContractById,
  invalidateContractsCache,
  updateContractStatus,
} from './contracts'
import { can, getActiveDemoRole } from './roles'

const API_BASE_URL = 'http://localhost:8080'

// In-memory store cloned from seeded version data for Demo Mode.
const versionStore = new Map()

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function toIdKey(id) {
  return id == null ? '' : String(id)
}

function cloneVersion(version) {
  return {
    ...version,
    id: toIdKey(version.id),
    contractId: toIdKey(version.contractId),
    clauses: (version.clauses || []).map((clause) => ({ ...clause })),
  }
}

function formatHeadingWords(rawTitle = '') {
  const clean = String(rawTitle || '').replace(/[:.\-–—]+$/, '').trim()
  if (!clean) return ''
  const isAllUpper = clean === clean.toUpperCase() && clean !== clean.toLowerCase()
  if (!isAllUpper) return clean
  const acronyms = new Set(['SLA', 'IP', 'GDPR', 'CCPA', 'AI', 'NDA', 'MSA', 'SOW', 'DPA'])
  return clean
    .split(/\s+/)
    .map((w, idx) => {
      if (acronyms.has(w.replace(/[^A-Za-z]/g, ''))) return w
      if (idx > 0 && ['AND', 'OF', 'FOR', 'THE', 'TO'].includes(w)) return w.toLowerCase()
      return w.length > 1 ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w
    })
    .join(' ')
}

function contentToClauses(content = '', fallbackTitle = 'Agreement Terms') {
  const preSplit = String(content || '')
    .replace(/\r\n/g, '\n')
    .replace(/\n(?=\s*(?:(?:Section|Article|Clause)\s+)?\d+(?:\.\d+)?\s*[.):])/g, '\n\n')

  const blocks = preSplit
    .split(/\n\s*\n+/)
    .map((block) => block.trim())
    .filter(Boolean)

  if (blocks.length === 0) {
    return [
      {
        id: 'sec-1',
        title: fallbackTitle || 'Contract Terms',
        text: 'No contract text recorded.',
      },
    ]
  }

  return blocks.map((block, index) => {
    const lines = block.split(/\r?\n/)
    const firstLine = lines[0]?.trim() || ''
    const inlineMatch = firstLine.match(
      /^\s*(?:(?:Section|Article|Clause)\s+)?(\d+(?:\.\d+)?)\s*[\.):\-–—]?\s*([A-Za-z][^\r\n:–—]*?)(?=\s*(?::|–|—|\r?\n|\.|$))/i
    )
    if (inlineMatch) {
      const num = inlineMatch[1].trim()
      const rawHeading = (inlineMatch[2] || '').trim()
      const words = rawHeading ? rawHeading.split(/\s+/) : []
      const title =
        rawHeading && words.length <= 6 && rawHeading.length <= 54
          ? `Section ${num} · ${formatHeadingWords(rawHeading)}`
          : `Section ${num}`
      let bodyText = lines.length > 1 ? lines.slice(1).join('\n').trim() : block
      const colonIdx = firstLine.indexOf(':')
      if (lines.length === 1 && colonIdx > 0 && colonIdx <= 60) {
        bodyText = firstLine.slice(colonIdx + 1).trim()
      }
      return {
        id: `sec-${index + 1}`,
        title,
        text: bodyText || block,
      }
    }
    const hasHeading = lines.length > 1 && firstLine.length <= 64
    return {
      id: `sec-${index + 1}`,
      title: hasHeading ? formatHeadingWords(firstLine) : `Section ${index + 1}`,
      text: hasHeading ? lines.slice(1).join('\n').trim() : block,
    }
  })
}

function getOrSeedDemoList(contractId, contract) {
  const key = toIdKey(contractId)
  if (!versionStore.has(key)) {
    const seed = MOCK_VERSIONS[key]
    if (Array.isArray(seed) && seed.length > 0) {
      versionStore.set(key, seed.map(cloneVersion))
    } else if (contract) {
      versionStore.set(key, [
        {
          id: `${key}-v1`,
          contractId: key,
          version: 'v1',
          number: 1,
          summary: 'Initial contract version',
          author: contract.owner || contract.createdBy || 'You',
          date:
            contract.lastUpdated ||
            contract.effectiveDate ||
            new Date().toISOString().slice(0, 10),
          status: contract.status || 'Draft',
          clauses: contentToClauses(contract.content || contract.summary, contract.name),
        },
      ])
    } else {
      versionStore.set(key, [])
    }
  }
  return versionStore.get(key)
}

function syncStatusesWithContract(list, contractStatus) {
  if (list.length === 0) return []
  const maxNum = list.reduce((max, item) => Math.max(max, item.number || 0), 0)
  return list.map((item) => {
    const isLatest = (item.number || 0) === maxNum
    return {
      ...cloneVersion(item),
      status: isLatest ? contractStatus || item.status : 'Superseded',
    }
  })
}

function mapBackendVersion(dto, maxVersionNum, contractStatus) {
  const versionNum = Number(dto.versionNumber || 1)
  const isLatest = versionNum === maxVersionNum
  return {
    id: toIdKey(dto.id),
    contractId: toIdKey(dto.contractId),
    version: `v${versionNum}`,
    number: versionNum,
    title: dto.title || '',
    clientName: dto.clientName || '',
    content: dto.content || '',
    summary:
      versionNum === 1
        ? 'Initial contract version'
        : `Updated snapshot (${dto.title || 'v' + versionNum})`,
    author: dto.createdByEmail || 'System',
    date: (dto.createdAt || '').slice(0, 10) || new Date().toISOString().slice(0, 10),
    status: isLatest ? contractStatus || 'Draft' : 'Superseded',
    clauses: contentToClauses(dto.content, dto.title),
  }
}

async function fetchBackendVersions(contractId, signal) {
  const response = await fetch(
    `${API_BASE_URL}/api/contracts/${encodeURIComponent(contractId)}/versions`,
    {
      method: 'GET',
      credentials: 'include',
      signal,
    }
  )

  if (!response.ok) {
    let message = `Could not load version history (${response.status}).`
    try {
      const body = await response.json()
      if (body?.message) message = body.message
    } catch {
      // Ignore parse error
    }
    throw new Error(message)
  }

  return response.json()
}

export async function getVersions(contractId, options = {}) {
  if (!contractId) return []

  if (isDemoSession()) {
    await delay(120)
    const contract = await getContractById(contractId)
    const list = getOrSeedDemoList(contractId, contract)
    return syncStatusesWithContract(list, contract?.status)
  }

  const [rawVersions, contract] = await Promise.all([
    fetchBackendVersions(contractId, options.signal),
    getContractById(contractId).catch(() => null),
  ])

  const safeList = Array.isArray(rawVersions) ? rawVersions : []
  const maxNum = safeList.reduce((max, item) => Math.max(max, Number(item.versionNumber || 0)), 0)
  return safeList.map((dto) => mapBackendVersion(dto, maxNum, contract?.status))
}

export async function restoreVersion(contractId, sourceVersionId) {
  if (!can(getActiveDemoRole(), 'edit')) {
    throw new Error('You do not have permission to restore versions.')
  }

  if (isDemoSession()) {
    await delay(160)
    const contract = await getContractById(contractId)
    if (!contract) {
      throw new Error('Contract not found.')
    }
    const list = getOrSeedDemoList(contractId, contract)
    const source = list.find((v) => toIdKey(v.id) === toIdKey(sourceVersionId))
    if (!source) {
      throw new Error('Source version not found.')
    }

    const maxNumber = list.reduce((max, item) => Math.max(max, item.number || 0), 0)
    const nextNumber = maxNumber + 1
    const today = new Date().toISOString().slice(0, 10)

    const restored = {
      id: `${toIdKey(contractId)}-v${nextNumber}-${Date.now()}`,
      contractId: toIdKey(contractId),
      version: `v${nextNumber}`,
      number: nextNumber,
      summary: `Restored from ${source.version}`,
      author: 'You',
      date: today,
      status: 'Draft',
      clauses: (source.clauses || []).map((clause) => ({ ...clause })),
    }

    list.push(restored)
    const updatedContract = await updateContractStatus(contractId, 'Draft')
    return {
      version: cloneVersion(restored),
      versions: syncStatusesWithContract(list, updatedContract.status),
      contract: updatedContract,
    }
  }

  const currentVersions = await getVersions(contractId)
  const source = currentVersions.find((v) => toIdKey(v.id) === toIdKey(sourceVersionId))
  if (!source) {
    throw new Error('Source version not found.')
  }
  const contract = await getContractById(contractId)
  if (!contract) {
    throw new Error('Contract not found.')
  }

  const response = await fetch(`${API_BASE_URL}/api/contracts/${encodeURIComponent(contractId)}`, {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: source.title || contract.title,
      clientName: source.clientName || contract.clientName,
      content: source.content || contract.content,
      renewalDate: contract.renewalDate || null,
      expiryDate: contract.expiryDate || null,
      crmDealId: contract.crmDealId || null,
      crmSource: contract.crmSource || null,
      dealValue: contract.dealValue ?? null,
    }),
  })

  if (!response.ok) {
    let message = `Could not restore version (${response.status}).`
    try {
      const body = await response.json()
      if (body?.message) message = body.message
    } catch {
      // Ignore parse error
    }
    throw new Error(message)
  }

  invalidateContractsCache()
  const [updatedContract, syncedVersions] = await Promise.all([
    getContractById(contractId),
    getVersions(contractId),
  ])
  const sorted = [...syncedVersions].sort((a, b) => (a.number || 0) - (b.number || 0))
  const latest = sorted[sorted.length - 1]
  return {
    version: latest,
    versions: sorted,
    contract: updatedContract,
  }
}

export async function approveVersion(contractId, versionId) {
  if (!can(getActiveDemoRole(), 'approve')) {
    throw new Error('You do not have permission to approve versions.')
  }

  if (isDemoSession()) {
    await delay(160)
    const contract = await getContractById(contractId)
    if (!contract) {
      throw new Error('Contract not found.')
    }
    const list = getOrSeedDemoList(contractId, contract)
    const target = list.find((v) => toIdKey(v.id) === toIdKey(versionId))
    if (!target) {
      throw new Error('Version not found.')
    }
    const updatedContract = await updateContractStatus(contractId, 'Approved')
    const synced = syncStatusesWithContract(list, updatedContract.status)
    return {
      version: synced.find((v) => toIdKey(v.id) === toIdKey(versionId)) || cloneVersion(target),
      versions: synced,
      contract: updatedContract,
    }
  }

  const updatedContract = await updateContractStatus(contractId, 'Approved')
  const syncedVersions = await getVersions(contractId)
  const target =
    syncedVersions.find((v) => toIdKey(v.id) === toIdKey(versionId)) || syncedVersions[0]
  return {
    version: target,
    versions: syncedVersions,
    contract: updatedContract,
  }
}
