// Builds an acyclic forest of contract trees from a flat list of contract records.
// - A missing or unknown parentId promotes the record to a root (master agreement).
// - Guards against self-links and multi-node circular parentId chains so every
//   record appears exactly once with zero infinite loops.

export function buildContractTree(contracts = []) {
  const safeList = Array.isArray(contracts) ? contracts.filter((c) => c && c.id != null) : []

  // Map id -> cloned tree node
  const byId = new Map()
  for (const contract of safeList) {
    byId.set(contract.id, {
      ...contract,
      children: [],
    })
  }

  // Accepted parent links after cycle detection
  const parentById = new Map()

  const wouldCreateCycle = (childId, candidateParentId) => {
    if (candidateParentId === childId) return true
    const visited = new Set([childId])
    let cursor = candidateParentId
    while (cursor != null) {
      if (visited.has(cursor)) return true
      visited.add(cursor)
      cursor = parentById.get(cursor) ?? null
    }
    return false
  }

  for (const contract of safeList) {
    const pid = contract.parentId
    if (pid == null || !byId.has(pid)) {
      parentById.set(contract.id, null)
      continue
    }
    if (wouldCreateCycle(contract.id, pid)) {
      parentById.set(contract.id, null)
      continue
    }
    parentById.set(contract.id, pid)
  }

  const roots = []
  for (const contract of safeList) {
    const node = byId.get(contract.id)
    const parentId = parentById.get(contract.id)
    if (parentId != null && byId.has(parentId)) {
      byId.get(parentId).children.push(node)
    } else {
      roots.push(node)
    }
  }

  return { roots, byId, parentById }
}

// Returns the ordered path from root master down to the given contract id.
export function getContractPath(id, parentById, byId) {
  if (id == null || !byId.has(id)) return []
  const path = []
  const visited = new Set()
  let cursor = id
  while (cursor != null && byId.has(cursor) && !visited.has(cursor)) {
    visited.add(cursor)
    path.unshift(byId.get(cursor))
    cursor = parentById.get(cursor) ?? null
  }
  return path
}

// Returns the root master id for any contract id.
export function getRootId(id, parentById, byId) {
  const path = getContractPath(id, parentById, byId)
  return path.length > 0 ? path[0].id : null
}

// Returns ancestor ids (excluding the contract itself) so parents can be expanded.
export function getAncestorIds(id, parentById, byId) {
  const path = getContractPath(id, parentById, byId)
  return path.slice(0, -1).map((node) => node.id)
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
    if (parentById.get(contract.id) != null) {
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
