// ClauseFlow — Pure PulseScore calculator (0-100)
// Formula: Start 100
//   - minus 15 per failed RuleGuard rule
//   - minus 10 per High-risk clause
//   - minus 15 if expiring within 30 days (including overdue)
// Minimum 0.

import { evaluatePlaybookRules } from './playbook.js'
import { getDaysUntilExpiry } from './renewals.js'

export function calculatePulseScore({
  contract,
  clauses = [],
  rules = {},
  now = new Date(),
}) {
  const safeClauses = Array.isArray(clauses) ? clauses : []
  const evaluation = evaluatePlaybookRules(safeClauses, rules)
  const failedRules = evaluation.results.filter((r) => !r.passed)
  const highRiskClauses = safeClauses.filter((c) => c.risk === 'High')
  const daysLeft = getDaysUntilExpiry(contract?.expiryDate || contract?.renewalDate, now)
  const expiringSoon = daysLeft !== null && daysLeft <= 30

  let score = 100
  const deductions = []

  for (const rule of failedRules) {
    score -= 15
    deductions.push({
      id: `rule-${rule.id}`,
      category: 'Playbook rule',
      label: `Failed rule: ${rule.label}`,
      points: -15,
      detail: rule.message,
    })
  }

  for (const clause of highRiskClauses) {
    score -= 10
    const cleanSection = clause.section ? `${clause.section}` : 'Section'
    const cleanTitle = clause.title || 'Flagged clause'
    deductions.push({
      id: `risk-${clause.id}`,
      category: 'High-risk clause',
      label: `${cleanSection} · ${cleanTitle}`,
      points: -10,
      detail: clause.reason || clause.text,
    })
  }

  if (expiringSoon) {
    score -= 15
    deductions.push({
      id: 'expiry-30d',
      category: 'Expiry window',
      label: daysLeft < 0 ? 'Contract overdue' : 'Expiring within 30 days',
      points: -15,
      detail:
        daysLeft < 0
          ? `Expired ${Math.abs(daysLeft)} day(s) ago (${contract?.expiryDate}).`
          : `${daysLeft} day(s) left until ${contract?.expiryDate}.`,
    })
  }

  const finalScore = Math.max(0, score)
  const label =
    finalScore >= 80
      ? 'Healthy'
      : finalScore >= 60
        ? 'Needs Attention'
        : 'At Risk'

  return {
    score: finalScore,
    label,
    deductions,
    failedRuleCount: failedRules.length,
    passedRuleCount: evaluation.passedCount,
    highRiskCount: highRiskClauses.length,
    daysLeft,
    expiringSoon,
    evaluation,
  }
}
