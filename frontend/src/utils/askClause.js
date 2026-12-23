// ClauseFlow — Deterministic Q&A matcher for AskClause (Demo mode — no AI / no API calls)
// Answers come solely from contract metadata and clauses, citing exact sections.

export function getSuggestedQuestions(contract, clauses = []) {
  const suggestions = []
  if (clauses.some((c) => Number.isFinite(c.paymentDays))) {
    suggestions.push('What are the payment terms?')
  }
  if (clauses.some((c) => typeof c.hasLiabilityCap === 'boolean')) {
    suggestions.push('Is there a liability cap?')
  }
  if (clauses.some((c) => Number.isFinite(c.noticeDays))) {
    suggestions.push('How much termination notice is required?')
  }
  if (clauses.some((c) => c.risk === 'High')) {
    suggestions.push('Which clauses are high risk?')
  }
  if (contract?.expiryDate) {
    suggestions.push('When does this contract expire?')
  }
  if (suggestions.length < 4) {
    suggestions.push('What does the confidentiality clause say?')
  }
  return suggestions.slice(0, 4)
}

export function answerContractQuestion(question = '', contract = null, clauses = []) {
  const clean = question.trim().toLowerCase()
  if (!clean || !contract) {
    return {
      found: false,
      answer: 'Not found in this contract.',
      citation: null,
    }
  }

  // Metadata queries: expiry / renewal / counterparty / owner / value / status
  if (/\b(expire|expiry|renewal|renew|end date)\b/.test(clean) && contract.expiryDate) {
    return {
      found: true,
      answer: `${contract.name} expires on ${contract.expiryDate}.`,
      citation: 'Contract Metadata · Expiry Date',
    }
  }

  if (/\b(who owns|owner|responsible)\b/.test(clean) && contract.owner) {
    return {
      found: true,
      answer: `The contract owner is ${contract.owner}.`,
      citation: 'Contract Metadata · Owner',
    }
  }

  if (/\b(counterparty|vendor|client|party|with whom)\b/.test(clean) && contract.counterparty) {
    return {
      found: true,
      answer: `The counterparty on this agreement is ${contract.counterparty}.`,
      citation: 'Contract Metadata · Counterparty',
    }
  }

  if (/\b(value|worth|cost|price|amount)\b/.test(clean) && contract.value && contract.value !== 'N/A') {
    return {
      found: true,
      answer: `The recorded contract value is ${contract.value}.`,
      citation: 'Contract Metadata · Value',
    }
  }

  if (/\b(high risk|risky|biggest risk|risks)\b/.test(clean)) {
    const highRisk = clauses.filter((c) => c.risk === 'High')
    if (highRisk.length > 0) {
      return {
        found: true,
        answer: highRisk.map((c) => `${c.title}: ${c.reason}`).join(' '),
        citation: highRisk.map((c) => `${c.section} (${c.title})`).join(', '),
      }
    }
    return {
      found: false,
      answer: 'Not found in this contract.',
      citation: null,
    }
  }

  // Match clauses strictly by meaningful keywords
  const queryWords = clean
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !['what', 'when', 'does', 'this', 'that', 'with', 'from', 'have', 'there', 'the', 'and', 'for', 'are', 'about', 'say', 'how', 'much'].includes(w))

  let bestClause = null
  let bestScore = 0

  for (const clause of clauses) {
    const haystack = `${clause.title} ${clause.text} ${(clause.keywords || []).join(' ')}`.toLowerCase()
    let score = 0
    for (const word of queryWords) {
      if ((clause.keywords || []).some((kw) => kw.toLowerCase().includes(word) || word.includes(kw.toLowerCase()))) {
        score += 3
      } else if (clause.title.toLowerCase().includes(word)) {
        score += 2
      } else if (haystack.includes(word)) {
        score += 1
      }
    }
    if (score > bestScore) {
      bestScore = score
      bestClause = clause
    }
  }

  if (bestClause && bestScore >= 2) {
    return {
      found: true,
      answer: bestClause.text,
      citation: `${bestClause.section} · ${bestClause.title}`,
    }
  }

  return {
    found: false,
    answer: 'Not found in this contract.',
    citation: null,
  }
}
