// Rule-based contract clause risk analyzer shared by RiskLens and contract risk scoring

const SECTION_HEADING_RE =
  /^\s*(?:(?:Section|Article|Clause)\s+)?(\d+(?:\.\d+)?)\s*[\.):\-–—]?\s*([A-Za-z][^\r\n:–—]*?)(?=\s*(?::|–|—|\r?\n|\.|$))/i
const BARE_SECTION_START_RE = /^\s*(?:Section|Article|Clause)\s+(\d+(?:\.\d+)?)\b/i
const UPPERCASE_ACRONYMS = new Set([
  'SLA', 'IP', 'GDPR', 'CCPA', 'AI', 'NDA', 'MSA', 'SOW', 'DPA', 'RTO', 'RPO', 'ACH', 'USD', 'SOC',
])
const SMALL_TITLE_WORDS = new Set(['AND', 'OF', 'FOR', 'THE', 'TO', 'IN', 'ON'])
const NET_DAYS_RE =
  /(?:net[-\s]*(\d{1,3})|within\s+(?:[a-z-]+\s+\()?(\d{1,3})\)?\s+days\s+of\s+(?:invoice|receipt))/i
const NOTICE_DAYS_RE =
  /(?:\((\d{1,3})\)|\b(\d{1,3}))\s+days['’]?\s*(?:prior\s+)?(?:written\s+)?notice/i

function containsAny(haystack, needles) {
  return needles.some((needle) => haystack.includes(needle))
}

function formatSectionTitle(rawTitle = '') {
  const trimmed = String(rawTitle || '').replace(/[:.\-–—]+$/, '').trim()
  if (!trimmed) return ''
  const isAllUpper = trimmed === trimmed.toUpperCase() && trimmed !== trimmed.toLowerCase()
  if (!isAllUpper) return trimmed
  return trimmed
    .split(/\s+/)
    .map((token, idx) => {
      const cleanAlpha = token.replace(/[^A-Za-z]/g, '')
      if (UPPERCASE_ACRONYMS.has(cleanAlpha)) return token
      if (idx > 0 && SMALL_TITLE_WORDS.has(token)) return token.toLowerCase()
      return token.length > 1
        ? token.charAt(0).toUpperCase() + token.slice(1).toLowerCase()
        : token
    })
    .join(' ')
}

function extractRelevantSnippet(fullText, terms) {
  const trimmed = String(fullText || '').trim()
  if (trimmed.length <= 320) return trimmed
  const lower = trimmed.toLowerCase()
  for (const term of terms) {
    const pos = lower.indexOf(term.toLowerCase())
    if (pos >= 0) {
      const start = Math.max(0, pos - 90)
      const end = Math.min(trimmed.length, pos + 220)
      const prefix = start > 0 ? '...' : ''
      const suffix = end < trimmed.length ? '...' : ''
      return `${prefix}${trimmed.slice(start, end).trim()}${suffix}`
    }
  }
  return `${trimmed.slice(0, 300).trim()}...`
}

function extractSectionLabel(block, index) {
  const firstLine = block.split('\n', 2)[0].trim()
  const match = firstLine.match(SECTION_HEADING_RE)
  if (match) {
    const num = match[1].trim()
    const rawTitle = (match[2] || '').trim()
    const words = rawTitle ? rawTitle.split(/\s+/) : []
    if (rawTitle && words.length <= 6 && rawTitle.length <= 54) {
      return `Section ${num} · ${formatSectionTitle(rawTitle)}`
    }
    return `Section ${num}`
  }
  const bareMatch = firstLine.match(BARE_SECTION_START_RE)
  if (bareMatch) {
    return `Section ${bareMatch[1].trim()}`
  }
  return `Section ${index}`
}

function stripHeadingPrefix(block) {
  const lines = block.split('\n')
  if (
    lines.length >= 2 &&
    (SECTION_HEADING_RE.test(lines[0].trim()) || BARE_SECTION_START_RE.test(lines[0].trim()))
  ) {
    return lines.slice(1).join('\n').trim()
  }
  const colonIdx = block.indexOf(':')
  if (colonIdx > 0 && colonIdx <= 60) {
    const prefix = block.slice(0, colonIdx).trim()
    if (/^\d+(?:\.\d+)?\.?\s+[A-Za-z]/.test(prefix)) {
      return block.slice(colonIdx + 1).trim()
    }
  }
  return block
}

function splitIntoSegments(content) {
  const normalized = String(content || '').replace(/\r\n/g, '\n').trim()
  if (!normalized) return []
  const preSplit = normalized.replace(
    /\n(?=\s*(?:(?:Section|Article|Clause)\s+)?\d+(?:\.\d+)?\s*[.):])/g,
    '\n\n'
  )
  const rawBlocks = preSplit.split(/\n\s*\n+/)
  const segments = []
  let idx = 1

  for (const rawBlock of rawBlocks) {
    const block = rawBlock.trim()
    if (!block) continue
    const section = extractSectionLabel(block, idx)
    const body = stripHeadingPrefix(block)
    const sentenceMarks = (body.match(/[.;]/g) || []).length

    if (body.length > 260 || sentenceMarks > 2) {
      const sentences = body.split(/(?<=[.!?;])\s+/)
      for (const sentence of sentences) {
        const clean = sentence.trim()
        if (clean.length >= 18) {
          segments.push({ section, text: clean })
        }
      }
    } else {
      segments.push({ section, text: block })
    }
    idx += 1
  }

  return segments.length > 0 ? segments : [{ section: 'Section 1', text: normalized }]
}

function extractPaymentDays(text) {
  const match = text.match(NET_DAYS_RE)
  if (!match) return undefined
  const num = Number(match[1] || match[2])
  return Number.isFinite(num) ? num : undefined
}

function extractNoticeDays(text) {
  const match = text.match(NOTICE_DAYS_RE)
  if (!match) return undefined
  const num = Number(match[1] || match[2])
  return Number.isFinite(num) ? num : undefined
}

function detectHasLiabilityCap(text) {
  const lower = text.toLowerCase()
  if (!lower.includes('liability')) return undefined
  if (containsAny(lower, ['uncapped', 'unlimited liability', 'no monetary cap', 'no cap', 'without cap', 'without any cap'])) {
    return false
  }
  if (containsAny(lower, ['shall not exceed', 'capped at', 'aggregate liability'])) {
    return true
  }
  return undefined
}

function evaluateRulesForSegment(rawText) {
  const lower = rawText.toLowerCase()
  const matches = []

  // HIGH RISK
  if (
    containsAny(lower, [
      'uncapped',
      'unlimited liability',
      'no monetary cap',
      'no cap on',
      'without limit',
      'without cap',
      'without any cap',
      'no limitation of liability',
      'unlimited responsibility',
      'shall not be capped',
      'unlimited damages',
      'liable without limit',
      'excludes any cap',
    ])
  ) {
    matches.push({
      ruleKey: 'HIGH_UNCAPPED_LIABILITY',
      title: 'Uncapped Liability Exposure',
      risk: 'High',
      snippet: extractRelevantSnippet(rawText, [
        'uncapped',
        'unlimited',
        'no monetary cap',
        'no cap',
        'without cap',
        'without any cap',
        'without limit',
      ]),
      reason:
        'Removes or omits a monetary liability ceiling, exposing the business to unlimited financial damages.',
      plainExplanation:
        'There is no maximum dollar limit on liability for covered claims under this clause.',
      keywords: ['liability', 'uncapped', 'unlimited', 'damages', 'cap'],
    })
  } else if (
    containsAny(lower, ['one-sided liability', 'asymmetric liability']) ||
    (containsAny(lower, ['sole and exclusive remedy', 'total liability', 'aggregate liability', 'liability']) &&
      containsAny(lower, ['vendor', 'provider', 'consultant']) &&
      containsAny(lower, ['customer', 'client']) &&
      containsAny(lower, ['except', 'excluded', 'gross negligence', '$25,000', '$10,000', 'one month', '1 month'])) ||
    (lower.includes('liability') && lower.includes('shall not exceed') && lower.includes('gross negligence'))
  ) {
    matches.push({
      ruleKey: 'HIGH_ONE_SIDED_CAP',
      title: 'One-Sided Liability Cap',
      risk: 'High',
      snippet: extractRelevantSnippet(rawText, ['liability', 'not exceed', 'exclusive remedy', 'gross negligence']),
      reason:
        'Liability limit is asymmetric or capped far below contract value, including severe failures or gross negligence.',
      plainExplanation:
        "One party's total liability is tightly capped while leaving the other side with disproportionate exposure.",
      keywords: ['liability', 'cap', 'asymmetric', 'damages', 'negligence'],
    })
  }

  if (
    containsAny(lower, ['indemnif', 'hold harmless']) &&
    containsAny(lower, [
      'own negligence',
      'sole negligence',
      "vendor's negligence",
      "provider's negligence",
      "consultant's negligence",
      'negligence',
      'no monetary cap',
    ])
  ) {
    matches.push({
      ruleKey: 'HIGH_NEGLIGENCE_INDEMNITY',
      title: 'Broad / Negligence Indemnification',
      risk: 'High',
      snippet: extractRelevantSnippet(rawText, ['indemnif', 'hold harmless', 'negligence']),
      reason:
        "Requires indemnification covering the counterparty's own negligence or imposes uncapped indemnity obligations.",
      plainExplanation:
        "You may have to pay legal claims or damages even when the vendor's own negligence caused the issue.",
      keywords: ['indemnity', 'indemnification', 'negligence', 'claims', 'liability'],
    })
  }

  if (
    (containsAny(lower, [
      '100%',
      'full remaining',
      'remaining contract value',
      'remaining committed',
      'entire remaining',
      'accelerated fees',
      'early-cancellation fee',
      'early termination fee',
      '20% early',
    ]) &&
      containsAny(lower, ['terminat', 'cancel', 'remaining', 'convenience', 'fee'])) ||
    (lower.includes('early termination') && containsAny(lower, ['penalty', '100%', 'remaining']))
  ) {
    matches.push({
      ruleKey: 'HIGH_TERMINATION_PENALTY',
      title: 'Early Termination Penalty',
      risk: 'High',
      snippet: extractRelevantSnippet(rawText, ['100%', 'remaining', 'termination', 'cancellation', 'penalty']),
      reason:
        'Early exit triggers up to 100% of remaining committed fees or heavy cancellation penalties regardless of performance.',
      plainExplanation:
        'Ending the contract early requires paying the remaining fees or a steep cancellation penalty.',
      keywords: ['termination', 'penalty', '100%', 'cancellation', 'exit'],
    })
  }

  if (
    containsAny(lower, ['suspend access immediately', 'without notice', '48 hours', 'forty-eight (48) hours']) &&
    containsAny(lower, ['delinquency', 'breach', 'incident', 'suspend'])
  ) {
    matches.push({
      ruleKey: 'HIGH_SUSPENSION_OR_SLA',
      title: 'Immediate Suspension / Tight Breach SLA',
      risk: 'High',
      snippet: extractRelevantSnippet(rawText, ['suspend', 'delinquency', '48 hours', 'forty-eight']),
      reason:
        'Allows abrupt service suspension with minimal cure window or enforces strict incident-notice SLA penalties.',
      plainExplanation:
        'Service can be suspended rapidly upon late payment or tight breach reporting deadlines apply.',
      keywords: ['suspension', 'breach', 'sla', 'notice', 'delinquency'],
    })
  }

  // MEDIUM RISK
  if (
    containsAny(lower, ['late fee', 'late payment', 'overdue', 'delinquen', 'interest']) &&
    containsAny(lower, ['24%', '18%', '2%', '1.5%', 'per annum', 'per month', 'administrative fee'])
  ) {
    matches.push({
      ruleKey: 'MEDIUM_LATE_FEE',
      title: 'Aggressive Late Payment Fee',
      risk: 'Medium',
      snippet: extractRelevantSnippet(rawText, ['late', 'overdue', 'interest', '24%', '2%', '1.5%']),
      reason:
        'Applies steep late payment interest or administrative penalties (e.g., 1.5%–2% monthly or 18%–24% per annum).',
      plainExplanation: 'Overdue invoices accrue high monthly or annual interest charges.',
      keywords: ['payment', 'late', 'fee', 'interest', 'overdue', '24%'],
    })
  }

  if (
    containsAny(lower, ['auto-renew', 'autorenew', 'automatically renew', 'successive 12-month', 'uplift']) ||
    (containsAny(lower, ['60 days', 'sixty (60) days', '45 days', 'forty-five (45) days', '90 days', 'ninety (90) days']) &&
      containsAny(lower, ['renewal', 'renew', 'non-renewal', 'prior to expiration']))
  ) {
    matches.push({
      ruleKey: 'MEDIUM_AUTO_RENEWAL',
      title: 'Auto-Renewal & Notice Window',
      risk: 'Medium',
      snippet: extractRelevantSnippet(rawText, ['auto', 'renew', 'uplift', '60', '45', '90', 'notice']),
      reason:
        'Contains automatic renewal (potentially with price uplift) and a strict 45–90 day advance cancellation window.',
      plainExplanation:
        'The contract renews automatically unless written notice is sent well before the renewal deadline.',
      keywords: ['renewal', 'auto-renewal', 'notice', 'uplift', 'term'],
    })
  }

  if (
    containsAny(lower, [
      'net 7',
      'net-7',
      'net 10',
      'net-10',
      'net 14',
      'net-14',
      'net 15',
      'net-15',
      'net 60',
      'net-60',
      'sixty (60) days',
      'due upon receipt',
      'payable immediately',
    ])
  ) {
    matches.push({
      ruleKey: 'MEDIUM_PAYMENT_WINDOW',
      title: 'Non-Standard Payment Terms',
      risk: 'Medium',
      snippet: extractRelevantSnippet(rawText, ['net', 'payable', 'invoice', 'due upon', 'sixty']),
      reason:
        'Payment window falls outside the standard Net-30/45 window, impacting short-term cash flow or receivables.',
      plainExplanation:
        'Invoices have an unusually short or extended payment due window compared to standard Net-30 terms.',
      keywords: ['payment', 'invoice', 'net', 'days', 'billing'],
    })
  }

  if (
    containsAny(lower, [
      '"tbd"',
      'to be determined',
      'left blank',
      'not attached hereto',
      'deemed approval',
      'mutual email confirmation',
      'remain the sole property',
      'no annual cap on audit',
    ])
  ) {
    matches.push({
      ruleKey: 'MEDIUM_UNDEFINED_OR_IP',
      title: 'Undefined Schedule / Asymmetric Terms',
      risk: 'Medium',
      snippet: extractRelevantSnippet(rawText, ['tbd', 'blank', 'not attached', 'deemed', 'sole property', 'audit']),
      reason:
        'Leaves SLA targets, reference dates, acceptance criteria, or IP ownership ambiguous or favorable to one side.',
      plainExplanation:
        'Important operational metrics, schedules, or IP ownership terms are left open or weighted toward one party.',
      keywords: ['sla', 'tbd', 'deliverables', 'ip', 'audit', 'schedule'],
    })
  }

  // LOW RISK
  if (containsAny(lower, ['mutual confidentiality', 'confidential information', 'non-disclosure', 'receiving party', 'trade secrets'])) {
    matches.push({
      ruleKey: 'LOW_CONFIDENTIALITY',
      title: 'Confidentiality Protection',
      risk: 'Low',
      snippet: extractRelevantSnippet(rawText, ['confidential', 'non-disclosure', 'trade secrets']),
      reason:
        'Establishes standard confidentiality obligations protecting sensitive business and technical information.',
      plainExplanation: 'Both sides agree to keep confidential and proprietary information private.',
      keywords: ['confidentiality', 'nda', 'secrets', 'privacy'],
    })
  }

  if (containsAny(lower, ['governing law', 'laws of the state', 'jurisdiction', 'arbitration', 'delaware'])) {
    matches.push({
      ruleKey: 'LOW_GOVERNING_LAW',
      title: 'Governing Law & Jurisdiction',
      risk: 'Low',
      snippet: extractRelevantSnippet(rawText, ['governing law', 'jurisdiction', 'venue', 'delaware', 'arbitration']),
      reason: 'Specifies predictable governing law and dispute framework aligned with commercial standards.',
      plainExplanation: "Defines which state or country's laws apply if a legal dispute arises.",
      keywords: ['governing', 'law', 'jurisdiction', 'venue'],
    })
  }

  if (
    containsAny(lower, [
      'encryption',
      'aes-256',
      'tls',
      'soc 2',
      'iso 27001',
      'gdpr',
      'ccpa',
      'standard contractual clauses',
      '99.95%',
      '99.9%',
      'multi-region backups',
      'delete or return',
    ])
  ) {
    matches.push({
      ruleKey: 'LOW_SECURITY_SLA',
      title: 'Security, Privacy & Encryption SLA',
      risk: 'Low',
      snippet: extractRelevantSnippet(rawText, ['encryption', 'soc 2', 'gdpr', 'ccpa', '99.9', 'backups', 'delete']),
      reason:
        'Commits to recognized security controls, data privacy compliance, uptime SLA, or post-termination data deletion.',
      plainExplanation: 'Includes industry-standard security, encryption, privacy, and uptime safeguards.',
      keywords: ['security', 'encryption', 'soc', 'gdpr', 'sla', 'uptime'],
    })
  }

  if (
    !matches.some((m) => m.risk === 'High' || m.risk === 'Medium') &&
    containsAny(lower, ['net 30', 'net-30', 'thirty (30) days', 'material breach'])
  ) {
    matches.push({
      ruleKey: 'LOW_STANDARD_TERMS',
      title: 'Standard Commercial Terms',
      risk: 'Low',
      snippet: extractRelevantSnippet(rawText, ['net 30', 'thirty (30) days', 'material breach']),
      reason: 'Aligned with standard 30-day invoice and cure/termination protections.',
      plainExplanation: 'Follows standard Net-30 payment timing and balanced 30-day termination notice.',
      keywords: ['net 30', 'termination', 'notice', 'breach'],
    })
  }

  return matches
}

export function computeOverallRiskScore(clauses = []) {
  if (!Array.isArray(clauses) || clauses.length === 0) return 0
  let high = 0
  let medium = 0
  let low = 0
  for (const c of clauses) {
    if (c.risk === 'High') high += 1
    else if (c.risk === 'Medium') medium += 1
    else low += 1
  }
  const totalClauses = clauses.length
  return Math.max(
    0,
    Math.min(100, Math.round((high * 100 + medium * 50 + low * 15) / totalClauses))
  )
}

export function computeRiskAnalysisFromText(content, contractId = 'contract') {
  const cleanContent = String(content || '').trim()
  if (!cleanContent) {
    return {
      contractId,
      overallRiskScore: 0,
      highRiskCount: 0,
      mediumRiskCount: 0,
      lowRiskCount: 0,
      analysisSource: 'STANDARD',
      clauses: [],
    }
  }

  const segments = splitIntoSegments(cleanContent)
  const findings = []
  const seen = new Set()
  let seq = 1

  for (const segment of segments) {
    const matches = evaluateRulesForSegment(segment.text)
    for (const match of matches) {
      const dedupeKey = `${match.ruleKey}::${segment.section}`
      if (seen.has(dedupeKey)) continue
      seen.add(dedupeKey)
      findings.push({
        id: `contract-${contractId}-rule-${seq++}`,
        contractId,
        section: segment.section,
        title: match.title,
        risk: match.risk,
        text: match.snippet || segment.text,
        reason: match.reason,
        plainExplanation: match.plainExplanation,
        keywords: match.keywords,
        paymentDays: extractPaymentDays(segment.text),
        noticeDays: extractNoticeDays(segment.text),
        hasLiabilityCap: detectHasLiabilityCap(segment.text),
      })
    }
  }

  if (findings.length === 0) {
    const fallback = segments.slice(0, 3)
    fallback.forEach((segment, index) => {
      findings.push({
        id: `contract-${contractId}-std-${index + 1}`,
        contractId,
        section: segment.section,
        title: 'Standard Contractual Term',
        risk: 'Low',
        text: segment.text,
        reason:
          'Reviewed against ClauseFlow risk patterns; no elevated liability, penalty, or renewal traps detected.',
        plainExplanation: 'Standard commercial contract language with no abnormal risk indicators.',
        keywords: ['clause'],
        paymentDays: extractPaymentDays(segment.text),
        noticeDays: extractNoticeDays(segment.text),
        hasLiabilityCap: detectHasLiabilityCap(segment.text),
      })
    })
  }

  const rank = { High: 0, Medium: 1, Low: 2 }
  findings.sort((a, b) => (rank[a.risk] ?? 2) - (rank[b.risk] ?? 2))

  let highRiskCount = 0
  let mediumRiskCount = 0
  let lowRiskCount = 0
  for (const item of findings) {
    if (item.risk === 'High') highRiskCount += 1
    else if (item.risk === 'Medium') mediumRiskCount += 1
    else lowRiskCount += 1
  }

  return {
    contractId,
    overallRiskScore: computeOverallRiskScore(findings),
    highRiskCount,
    mediumRiskCount,
    lowRiskCount,
    analysisSource: 'STANDARD',
    clauses: findings,
  }
}
