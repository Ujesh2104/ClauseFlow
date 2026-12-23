// ClauseFlow — Async clause & playbook rule service (localStorage demo store)
// Only this service imports mockClauses.js so a backend API can replace it cleanly.

import { MOCK_CLAUSES } from '../data/mockClauses'

const RULES_STORAGE_KEY = 'clauseflow_playbook_rules'

export const DEFAULT_PLAYBOOK_RULES = {
  paymentDaysMax: 45,
  liabilityCapRequired: true,
  noticeDaysMin: 30,
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function cloneClause(clause) {
  return {
    ...clause,
    keywords: Array.isArray(clause.keywords) ? [...clause.keywords] : [],
  }
}

export async function getClauses(contractId) {
  await delay(110)
  if (!contractId) return []
  const list = MOCK_CLAUSES[contractId] || []
  return list.map(cloneClause)
}

export async function getAllClausesMap() {
  await delay(120)
  const map = {}
  for (const [contractId, list] of Object.entries(MOCK_CLAUSES)) {
    map[contractId] = list.map(cloneClause)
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

export async function getPlaybookRules() {
  await delay(60)
  return readPlaybookRulesSync()
}

export async function savePlaybookRules(nextRules) {
  await delay(70)
  const clean = {
    paymentDaysMax: Math.max(1, Math.min(180, Number(nextRules?.paymentDaysMax) || 45)),
    liabilityCapRequired: Boolean(nextRules?.liabilityCapRequired),
    noticeDaysMin: Math.max(0, Math.min(180, Number(nextRules?.noticeDaysMin) || 0)),
  }
  try {
    localStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(clean))
  } catch {
    // Ignore storage errors
  }
  return clean
}

export async function resetPlaybookRules() {
  await delay(60)
  const fresh = { ...DEFAULT_PLAYBOOK_RULES }
  try {
    localStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(fresh))
  } catch {
    // Ignore storage errors
  }
  return fresh
}
