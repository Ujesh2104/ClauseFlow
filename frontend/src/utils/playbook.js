// ClauseFlow — Pure RuleGuard playbook evaluator (reused by PulseScore in Phase 3)

export function evaluatePlaybookRules(clauses = [], rules = {}) {
  const safeClauses = Array.isArray(clauses) ? clauses : []
  const paymentDaysMax = Number.isFinite(Number(rules.paymentDaysMax))
    ? Number(rules.paymentDaysMax)
    : 45
  const liabilityCapRequired =
    typeof rules.liabilityCapRequired === 'boolean' ? rules.liabilityCapRequired : true
  const noticeDaysMin = Number.isFinite(Number(rules.noticeDaysMin))
    ? Number(rules.noticeDaysMin)
    : 30

  const results = []

  // Rule 1: Payment days <= max
  const paymentClause = safeClauses.find((c) => Number.isFinite(c.paymentDays))
  if (paymentClause) {
    const passed = paymentClause.paymentDays <= paymentDaysMax
    results.push({
      id: 'paymentDaysMax',
      label: `Payment days max ${paymentDaysMax}`,
      passed,
      actualText: `${paymentClause.paymentDays} days`,
      thresholdText: `≤ ${paymentDaysMax} days`,
      clause: paymentClause,
      message: passed
        ? `Meets playbook limit (${paymentClause.paymentDays} days vs max ${paymentDaysMax}).`
        : `Exceeds playbook limit (${paymentClause.paymentDays} days vs max ${paymentDaysMax}).`,
    })
  } else {
    results.push({
      id: 'paymentDaysMax',
      label: `Payment days max ${paymentDaysMax}`,
      passed: true,
      actualText: 'Not applicable',
      thresholdText: `≤ ${paymentDaysMax} days`,
      clause: null,
      message: 'No payment window clause present in this agreement.',
    })
  }

  // Rule 2: Liability cap required
  const liabilityClause = safeClauses.find((c) => typeof c.hasLiabilityCap === 'boolean')
  if (!liabilityCapRequired) {
    results.push({
      id: 'liabilityCapRequired',
      label: 'Liability cap required',
      passed: true,
      actualText: 'Rule disabled',
      thresholdText: 'Optional',
      clause: liabilityClause || null,
      message: 'Liability cap requirement is currently turned off.',
    })
  } else if (liabilityClause && liabilityClause.hasLiabilityCap) {
    results.push({
      id: 'liabilityCapRequired',
      label: 'Liability cap required',
      passed: true,
      actualText: 'Present',
      thresholdText: 'Required',
      clause: liabilityClause,
      message: 'Agreement specifies an explicit liability cap.',
    })
  } else {
    results.push({
      id: 'liabilityCapRequired',
      label: 'Liability cap required',
      passed: false,
      actualText: 'Missing cap',
      thresholdText: 'Required',
      clause: liabilityClause || null,
      message: liabilityClause
        ? 'Clause omits an explicit monetary liability cap.'
        : 'No liability cap clause found in this agreement.',
    })
  }

  // Rule 3: Notice days >= min
  const noticeClause = safeClauses.find((c) => Number.isFinite(c.noticeDays))
  if (noticeClause) {
    const passed = noticeClause.noticeDays >= noticeDaysMin
    results.push({
      id: 'noticeDaysMin',
      label: `Notice days min ${noticeDaysMin}`,
      passed,
      actualText: `${noticeClause.noticeDays} days`,
      thresholdText: `≥ ${noticeDaysMin} days`,
      clause: noticeClause,
      message: passed
        ? `Meets minimum notice window (${noticeClause.noticeDays} days vs min ${noticeDaysMin}).`
        : `Below minimum notice window (${noticeClause.noticeDays} days vs min ${noticeDaysMin}).`,
    })
  } else {
    results.push({
      id: 'noticeDaysMin',
      label: `Notice days min ${noticeDaysMin}`,
      passed: true,
      actualText: 'Not applicable',
      thresholdText: `≥ ${noticeDaysMin} days`,
      clause: null,
      message: 'No termination notice clause found in this agreement.',
    })
  }

  const failedCount = results.filter((r) => !r.passed).length
  const passedCount = results.length - failedCount

  return { results, failedCount, passedCount, totalCount: results.length }
}
