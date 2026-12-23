// Word-level diff using Longest Common Subsequence (LCS).
// Zero external dependencies. Returns tokens: { type: 'equal' | 'added' | 'removed', text }.

function tokenize(text = '') {
  if (!text) return []
  return text.match(/\S+|\s+/g) || []
}

export function diffWords(oldText = '', newText = '') {
  const a = tokenize(oldText)
  const b = tokenize(newText)
  const m = a.length
  const n = b.length

  if (m === 0 && n === 0) return []
  if (m === 0) return b.map((text) => ({ type: 'added', text }))
  if (n === 0) return a.map((text) => ({ type: 'removed', text }))

  // DP matrix for LCS lengths (Uint16Array per row for fast low-memory diffing)
  const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1))

  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (a[i] === b[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1]
      }
    }
  }

  const raw = []
  let i = 0
  let j = 0
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      raw.push({ type: 'equal', text: a[i] })
      i += 1
      j += 1
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      raw.push({ type: 'removed', text: a[i] })
      i += 1
    } else {
      raw.push({ type: 'added', text: b[j] })
      j += 1
    }
  }

  while (i < m) {
    raw.push({ type: 'removed', text: a[i] })
    i += 1
  }
  while (j < n) {
    raw.push({ type: 'added', text: b[j] })
    j += 1
  }

  // Merge adjacent tokens of the same type for clean inline highlighting
  const merged = []
  for (const token of raw) {
    const last = merged[merged.length - 1]
    if (last && last.type === token.type) {
      last.text += token.text
    } else {
      merged.push({ ...token })
    }
  }
  return merged
}

export function alignClausePairs(fromClauses = [], toClauses = []) {
  const fromMap = new Map(fromClauses.map((clause) => [clause.id, clause]))
  const toMap = new Map(toClauses.map((clause) => [clause.id, clause]))

  const orderedIds = []
  const seen = new Set()

  for (const clause of toClauses) {
    if (!seen.has(clause.id)) {
      seen.add(clause.id)
      orderedIds.push(clause.id)
    }
  }
  for (const clause of fromClauses) {
    if (!seen.has(clause.id)) {
      seen.add(clause.id)
      orderedIds.push(clause.id)
    }
  }

  return orderedIds.map((id) => {
    const fromClause = fromMap.get(id) || null
    const toClause = toMap.get(id) || null
    const title = toClause?.title || fromClause?.title || 'Untitled clause'
    const fromText = fromClause?.text || ''
    const toText = toClause?.text || ''
    const tokens = diffWords(fromText, toText)
    const hasChanges = fromText !== toText

    let changeKind = 'unchanged'
    if (!fromClause && toClause) changeKind = 'added'
    else if (fromClause && !toClause) changeKind = 'removed'
    else if (hasChanges) changeKind = 'modified'

    return {
      id,
      title,
      fromText,
      toText,
      tokens,
      hasChanges,
      changeKind,
    }
  })
}
