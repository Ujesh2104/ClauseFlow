import { MOCK_VERSIONS } from '../data/mockVersions'
import { getContractById, updateContractStatus } from './contracts'

// In-memory store cloned from seeded version data.
// Older versions always display "Superseded"; the latest version mirrors the
// contract's live status from contracts.js so every page matches.
const versionStore = new Map()

function cloneVersion(version) {
  return {
    ...version,
    clauses: (version.clauses || []).map((clause) => ({ ...clause })),
  }
}

function getOrSeedList(contractId) {
  if (!versionStore.has(contractId)) {
    const seed = MOCK_VERSIONS[contractId] || []
    versionStore.set(contractId, seed.map(cloneVersion))
  }
  return versionStore.get(contractId)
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

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export async function getVersions(contractId) {
  await delay(140)
  if (!contractId) return []
  const [list, contract] = await Promise.all([
    Promise.resolve(getOrSeedList(contractId)),
    getContractById(contractId),
  ])
  return syncStatusesWithContract(list, contract?.status)
}

export async function restoreVersion(contractId, sourceVersionId) {
  await delay(180)
  const list = getOrSeedList(contractId)
  const source = list.find((v) => v.id === sourceVersionId)
  if (!source) {
    throw new Error('Source version not found.')
  }

  const maxNumber = list.reduce((max, item) => Math.max(max, item.number || 0), 0)
  const nextNumber = maxNumber + 1
  const today = new Date().toISOString().slice(0, 10)

  const restored = {
    id: `${contractId}-v${nextNumber}-${Date.now()}`,
    contractId,
    version: `v${nextNumber}`,
    number: nextNumber,
    summary: `Restored from ${source.version}`,
    author: 'You',
    date: today,
    status: 'Draft',
    clauses: (source.clauses || []).map((clause) => ({ ...clause })),
  }

  // Never deletes history — always appends a new version and updates contract status
  list.push(restored)
  const updatedContract = await updateContractStatus(contractId, 'Draft')
  return {
    version: cloneVersion(restored),
    versions: syncStatusesWithContract(list, updatedContract.status),
    contract: updatedContract,
  }
}

export async function approveVersion(contractId, versionId) {
  await delay(160)
  const list = getOrSeedList(contractId)
  const target = list.find((v) => v.id === versionId)
  if (!target) {
    throw new Error('Version not found.')
  }
  const updatedContract = await updateContractStatus(contractId, 'Approved')
  const synced = syncStatusesWithContract(list, updatedContract.status)
  return {
    version: synced.find((v) => v.id === versionId) || cloneVersion(target),
    versions: synced,
    contract: updatedContract,
  }
}
