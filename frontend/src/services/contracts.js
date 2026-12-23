import { MOCK_CONTRACTS } from '../data/mockContracts'
import { can, getActiveDemoRole } from './roles'

const STATUS_OVERRIDES_KEY = 'clauseflow_contract_status_overrides'

// Simulate brief latency so real REST API calls can drop in later seamlessly
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function normalizeStatus(status) {
  return status === 'Signed' ? 'Executed' : status
}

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

export async function getContracts() {
  await delay(140)
  const overrides = readStatusOverrides()
  return MOCK_CONTRACTS.map((contract) => applyOverrides(contract, overrides))
}

export async function getContractById(id) {
  await delay(100)
  const found = MOCK_CONTRACTS.find((contract) => contract.id === id)
  if (!found) return null
  const overrides = readStatusOverrides()
  return applyOverrides(found, overrides)
}

export async function updateContractStatus(id, nextStatus) {
  await delay(100)
  const found = MOCK_CONTRACTS.find((contract) => contract.id === id)
  if (!found) {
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
  return applyOverrides(found, overrides)
}

export async function updateContractExpiry(id, nextExpiryDate) {
  await delay(120)
  const actorRole = getActiveDemoRole()
  if (!can(actorRole, 'renew')) {
    throw new Error('You do not have permission to renew contracts.')
  }
  const found = MOCK_CONTRACTS.find((contract) => contract.id === id)
  if (!found) {
    throw new Error('Contract not found.')
  }
  if (!nextExpiryDate || !/^\d{4}-\d{2}-\d{2}$/.test(nextExpiryDate)) {
    throw new Error('Please choose a valid expiry date.')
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
  return applyOverrides(found, overrides)
}

export function computeContractStats(contracts = []) {
  return contracts.reduce(
    (acc, contract) => {
      acc.activeContracts += 1
      acc.pendingRedlines += contract.pendingRedlines || 0
      acc.highRiskClauses += contract.highRiskClauses || 0
      const status = normalizeStatus(contract.status)
      if (status === 'Executed') acc.signedCount += 1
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
