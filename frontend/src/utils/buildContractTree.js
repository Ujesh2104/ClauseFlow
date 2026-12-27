// Builds an acyclic forest of contract trees from a flat list of contract records.
// - A missing or unknown parentId promotes the record to a root (master agreement).
// - Guards against self-links and multi-node circular parentId chains so every
//   record appears exactly once with zero infinite loops.
// - Normalizes map keys to String(id) so number vs string ID comparisons never mismatch.

function toIdKey(id) {
  return id == null ? null : String(id)
}

export function buildContractTree(contracts = []) {
  const safeList = Array.isArray(contracts) ? contracts.filter((c) => c && c.id != null) : []

  // Map String(id) -> cloned tree node
  const byId = new Map()
  for (const contract of safeList) {
    const key = toIdKey(contract.id)
    byId.set(key, {
      ...contract,
      children: [],
    })
  }

  // Accepted parent links after cycle detection (keyed by String(id))
  const parentById = new Map()

  const wouldCreateCycle = (childKey, candidateParentKey) => {
    if (candidateParentKey === childKey) return true
    const visited = new Set([childKey])
    let cursor = candidateParentKey
    while (cursor != null) {
      if (visited.has(cursor)) return true
      visited.add(cursor)
      cursor = parentById.get(cursor) ?? null
    }
    return false
  }

  for (const contract of safeList) {
    const key = toIdKey(contract.id)
    const pidKey = toIdKey(contract.parentId)
    if (pidKey == null || !byId.has(pidKey)) {
      parentById.set(key, null)
      continue
    }
    if (wouldCreateCycle(key, pidKey)) {
      parentById.set(key, null)
      continue
    }
    parentById.set(key, pidKey)
  }

  const roots = []
  for (const contract of safeList) {
    const key = toIdKey(contract.id)
    const node = byId.get(key)
    const parentKey = parentById.get(key)
    if (parentKey != null && byId.has(parentKey)) {
      byId.get(parentKey).children.push(node)
    } else {
      roots.push(node)
    }
  }

  return { roots, byId, parentById }
}

// Returns the ordered path from root master down to the given contract id.
export function getContractPath(id, parentById, byId) {
  const startKey = toIdKey(id)
  if (startKey == null || !byId.has(startKey)) return []
  const path = []
  const visited = new Set()
  let cursor = startKey
  while (cursor != null && byId.has(cursor) && !visited.has(cursor)) {
    visited.add(cursor)
    path.unshift(byId.get(cursor))
    cursor = parentById.get(cursor) ?? null
  }
  return path
}

// Returns the root master id (as String) for any contract id.
export function getRootId(id, parentById, byId) {
  const path = getContractPath(id, parentById, byId)
  return path.length > 0 ? toIdKey(path[0].id) : null
}

// Returns ancestor ids (as String, excluding the contract itself) so parents can be expanded.
export function getAncestorIds(id, parentById, byId) {
  const path = getContractPath(id, parentById, byId)
  return path.slice(0, -1).map((node) => toIdKey(node.id))
}

// Checks whether a date string expires within the next `days` days (inclusive).
export function isExpiringSoon(expiryDate, days = 30, now = new Date()) {
  if (!expiryDate) return false
  const parsed = new Date(`${expiryDate}T00:00:00`)
  if (Number.isNaN(parsed.getTime())) return false
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const diffDays = (parsed.getTime() - startOfToday.getTime()) / (1000 * 60 * 60 * 24)
  return diffDays >= 0 && diffDays <= days
}

// Computes the 3 summary card metrics directly from the built tree.
export function computeTreeSummary(contracts = [], parentById = new Map(), now = new Date()) {
  let masterCount = 0
  let childCount = 0
  let expiringSoonCount = 0

  for (const contract of contracts) {
    if (!contract || contract.id == null) continue
    const key = toIdKey(contract.id)
    if (parentById.get(key) != null) {
      childCount += 1
    } else {
      masterCount += 1
    }
    if (isExpiringSoon(contract.expiryDate, 30, now)) {
      expiringSoonCount += 1
    }
  }

  return { masterCount, childCount, expiringSoonCount }
}
