// ClauseFlow — Clause & RiskLens analysis service (Backend API in Real Mode + Demo Mode fallback)

import { MOCK_CLAUSES } from '../data/mockClauses'
import { isDemoSession } from './auth'
import { getContracts, updateCachedContractRiskScore } from './contracts'
import { canAccessRoute, getActiveDemoRole } from './roles'
import { computeOverallRiskScore, computeRiskAnalysisFromText } from '../utils/clauseRiskAnalyzer'

const API_BASE_URL = 'http://localhost:8080'
const RULES_STORAGE_KEY = 'clauseflow_playbook_rules'

const riskCache = new Map()

export const DEFAULT_PLAYBOOK_RULES = {
  paymentDaysMax: 45,
  liabilityCapRequired: true,
  noticeDaysMin: 30,
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

if (typeof window !== 'undefined') {
  window.addEventListener('clauseflow:auth-changed', () => {
    riskCache.clear()
  })
}

function cloneClause(clause) {
  return {
    ...clause,
    keywords: Array.isArray(clause.keywords) ? [...clause.keywords] : [],
  }
}

function normalizeRiskLabel(risk) {
  const upper = String(risk || '').trim().toUpperCase()
  if (upper === 'HIGH') return 'High'
  if (upper === 'LOW') return 'Low'
  return 'Medium'
}

function normalizeAnalyzedClause(clause, contractId, index) {
  return {
    id: clause.id || `contract-${contractId}-clause-${index + 1}`,
    contractId: clause.contractId ?? contractId,
    section: clause.section || `Section ${index + 1}`,
    title: clause.title || 'Contract Clause',
    risk: normalizeRiskLabel(clause.risk),
    text: clause.text || '',
    reason: clause.reason || 'Flagged during risk inspection.',
    plainExplanation: clause.plainExplanation || clause.reason || '',
    keywords: Array.isArray(clause.keywords) ? clause.keywords : [],
    paymentDays: clause.paymentDays ?? undefined,
    noticeDays: clause.noticeDays ?? undefined,
    hasLiabilityCap: clause.hasLiabilityCap ?? undefined,
  }
}

function buildDemoAnalysis(contractId, contract = null) {
  if (MOCK_CLAUSES[contractId]) {
    const list = MOCK_CLAUSES[contractId].map(cloneClause)
    const highRiskCount = list.filter((c) => c.risk === 'High').length
    const mediumRiskCount = list.filter((c) => c.risk === 'Medium').length
    const lowRiskCount = list.filter((c) => c.risk === 'Low').length
    return {
      contractId,
      contractTitle: contract?.name || contract?.title || '',
      overallRiskScore: computeOverallRiskScore(list),
      highRiskCount,
      mediumRiskCount,
      lowRiskCount,
      analysisSource: 'Demo mode',
      clauses: list,
    }
  }
  const analyzed = computeRiskAnalysisFromText(contract?.content || '', contractId)
  return {
    ...analyzed,
    contractTitle: contract?.name || contract?.title || '',
    analysisSource: 'STANDARD',
  }
}

export async function getRiskAnalysis(contractId, { force = false, contract = null } = {}) {
  if (!contractId) {
    return {
      contractId: '',
      contractTitle: '',
      overallRiskScore: 0,
      highRiskCount: 0,
      mediumRiskCount: 0,
      lowRiskCount: 0,
      analysisSource: 'STANDARD',
      clauses: [],
    }
  }

  if (isDemoSession()) {
    await delay(90)
    if (!canAccessRoute(getActiveDemoRole(), '/features/risklens')) {
      return {
        contractId,
        contractTitle: '',
        overallRiskScore: 0,
        highRiskCount: 0,
        mediumRiskCount: 0,
        lowRiskCount: 0,
        analysisSource: 'Demo mode',
        clauses: [],
      }
    }
    return buildDemoAnalysis(contractId, contract)
  }

  const cacheKey = String(contractId)
  if (!force && riskCache.has(cacheKey)) {
    return riskCache.get(cacheKey)
  }

  let response
  try {
    response = await fetch(`${API_BASE_URL}/api/contracts/${contractId}/risk-analysis`, {
      method: force ? 'POST' : 'GET',
      credentials: 'include',
    })
  } catch {
    // Only use local rule analysis fallback if backend is unreachable
    const fallbackContract =
      contract ||
      (await getContracts().catch(() => [])).find((c) => String(c.id) === String(contractId))
    if (fallbackContract?.content) {
      return computeRiskAnalysisFromText(fallbackContract.content, contractId)
    }
    throw new Error('Cannot reach the ClauseFlow backend at http://localhost:8080.')
  }

  if (!response.ok) {
    let message = `Risk analysis request failed (${response.status}).`
    try {
      const contentType = response.headers.get('content-type') || ''
      if (contentType.includes('application/json')) {
        const body = await response.json()
        if (typeof body?.message === 'string' && body.message.trim()) {
          message = body.message.trim()
        }
      }
    } catch {
      // Ignore JSON parse errors
    }
    if (response.status === 404 && message.startsWith('Risk analysis request failed (404)')) {
      message = `Request failed (404) for /api/contracts/${contractId}/risk-analysis. Make sure Spring Boot is restarted.`
    }
    throw new Error(message)
  }

  const payload = await response.json()
  const clauses = Array.isArray(payload?.clauses)
    ? payload.clauses.map((c, idx) => normalizeAnalyzedClause(c, contractId, idx))
    : []

  const normalized = {
    contractId: payload?.contractId ?? contractId,
    contractTitle: payload?.contractTitle || contract?.name || '',
    overallRiskScore: Number.isFinite(Number(payload?.overallRiskScore))
      ? Number(payload.overallRiskScore)
      : computeOverallRiskScore(clauses),
    highRiskCount: Number.isFinite(Number(payload?.highRiskCount))
      ? Number(payload.highRiskCount)
      : clauses.filter((c) => c.risk === 'High').length,
    mediumRiskCount: Number.isFinite(Number(payload?.mediumRiskCount))
      ? Number(payload.mediumRiskCount)
      : clauses.filter((c) => c.risk === 'Medium').length,
    lowRiskCount: Number.isFinite(Number(payload?.lowRiskCount))
      ? Number(payload.lowRiskCount)
      : clauses.filter((c) => c.risk === 'Low').length,
    analysisSource: payload?.analysisSource || 'STANDARD',
    clauses,
  }

  riskCache.set(cacheKey, normalized)
  updateCachedContractRiskScore(contractId, normalized.overallRiskScore, normalized.highRiskCount)
  return normalized
}

export async function getClauses(contractId) {
  if (!canAccessRoute(getActiveDemoRole(), '/features/risklens')) return []
  if (!contractId) return []
  const analysis = await getRiskAnalysis(contractId)
  return analysis.clauses.map(cloneClause)
}

export async function getAllClausesMap() {
  if (!canAccessRoute(getActiveDemoRole(), '/features/risklens')) return {}

  if (isDemoSession()) {
    await delay(80)
    const map = {}
    for (const [contractId, list] of Object.entries(MOCK_CLAUSES)) {
      map[contractId] = list.map(cloneClause)
    }
    const contracts = await getContracts().catch(() => [])
    for (const contract of contracts) {
      if (!map[contract.id]) {
        map[contract.id] = computeRiskAnalysisFromText(contract.content || '', contract.id).clauses
      }
    }
    return map
  }

  const contracts = await getContracts().catch(() => [])
  const map = {}
  for (const contract of contracts) {
    const cached = riskCache.get(String(contract.id))
    if (cached?.clauses) {
      map[contract.id] = cached.clauses.map(cloneClause)
    } else {
      map[contract.id] = computeRiskAnalysisFromText(contract.content || '', contract.id).clauses
    }
  }
  return map
}

export function readPlaybookRulesSync() {
  try {
    const raw = localStorage.getItem(RULES_STORAGE_KEY)
    if (!raw) return { ...DEFAULT_PLAYBOOK_RULES }
    const parsed = JSON.parse(raw)
    return {
      paymentDaysMax:
        Number.isFinite(Number(parsed?.paymentDaysMax)) && Number(parsed.paymentDaysMax) > 0
          ? Number(parsed.paymentDaysMax)
          : DEFAULT_PLAYBOOK_RULES.paymentDaysMax,
      liabilityCapRequired:
        typeof parsed?.liabilityCapRequired === 'boolean'
          ? parsed.liabilityCapRequired
          : DEFAULT_PLAYBOOK_RULES.liabilityCapRequired,
      noticeDaysMin:
        Number.isFinite(Number(parsed?.noticeDaysMin)) && Number(parsed.noticeDaysMin) >= 0
          ? Number(parsed.noticeDaysMin)
          : DEFAULT_PLAYBOOK_RULES.noticeDaysMin,
    }
  } catch {
    return { ...DEFAULT_PLAYBOOK_RULES }
  }
}

function normalizePlaybookRules(raw = {}) {
  return {
    paymentDaysMax:
      Number.isFinite(Number(raw?.paymentDaysMax)) && Number(raw.paymentDaysMax) > 0
        ? Math.max(1, Math.min(180, Number(raw.paymentDaysMax)))
        : DEFAULT_PLAYBOOK_RULES.paymentDaysMax,
    liabilityCapRequired:
      typeof raw?.liabilityCapRequired === 'boolean'
        ? raw.liabilityCapRequired
        : DEFAULT_PLAYBOOK_RULES.liabilityCapRequired,
    noticeDaysMin:
      Number.isFinite(Number(raw?.noticeDaysMin)) && Number(raw.noticeDaysMin) >= 0
        ? Math.max(0, Math.min(180, Number(raw.noticeDaysMin)))
        : DEFAULT_PLAYBOOK_RULES.noticeDaysMin,
    updatedByEmail: raw?.updatedByEmail || null,
    updatedAt: raw?.updatedAt || null,
  }
}

async function fetchPlaybookJson(path, options = {}) {
  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      credentials: 'include',
      ...options,
    })
  } catch {
    throw new Error('Cannot reach the ClauseFlow backend at http://localhost:8080.')
  }

  if (!response.ok) {
    let message = `Request failed (${response.status}).`
    try {
      const body = await response.json()
      if (typeof body?.message === 'string' && body.message.trim()) {
        message = body.message.trim()
      }
    } catch {
      // Ignore parse error
    }
    throw new Error(message)
  }

  return normalizePlaybookRules(await response.json())
}

export async function getPlaybookRules() {
  if (isDemoSession()) {
    await delay(60)
    return readPlaybookRulesSync()
  }
  const rules = await fetchPlaybookJson('/api/ruleguard/rules', { method: 'GET' })
  try {
    localStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(rules))
  } catch {
    // Ignore storage errors
  }
  return rules
}

export async function savePlaybookRules(nextRules) {
  const clean = {
    paymentDaysMax: Math.max(1, Math.min(180, Number(nextRules?.paymentDaysMax) || 45)),
    liabilityCapRequired: Boolean(nextRules?.liabilityCapRequired),
    noticeDaysMin: Math.max(0, Math.min(180, Number(nextRules?.noticeDaysMin) || 0)),
  }

  if (isDemoSession()) {
    await delay(70)
    try {
      localStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(clean))
    } catch {
      // Ignore storage errors
    }
    return clean
  }

  const saved = await fetchPlaybookJson('/api/ruleguard/rules', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(clean),
  })
  try {
    localStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(saved))
  } catch {
    // Ignore storage errors
  }
  return saved
}

export async function resetPlaybookRules() {
  if (isDemoSession()) {
    await delay(60)
    const fresh = { ...DEFAULT_PLAYBOOK_RULES }
    try {
      localStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(fresh))
    } catch {
      // Ignore storage errors
    }
    return fresh
  }

  const fresh = await fetchPlaybookJson('/api/ruleguard/rules/reset', {
    method: 'POST',
  })
  try {
    localStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(fresh))
  } catch {
    // Ignore storage errors
  }
  return fresh
}
