import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Lock,
  RotateCcw,
  ShieldCheck,
  ShieldEllipsis,
  XCircle,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { isDemoSession } from '../services/auth'
import { getContracts } from '../services/contracts'
import {
  getClauses,
  getPlaybookRules,
  resetPlaybookRules,
  savePlaybookRules,
} from '../services/clauses'
import { evaluatePlaybookRules } from '../utils/playbook'
import { LUXURY_SPRING } from '../lib/motion'
import {
  CountUpNumber,
  MAROON_GLOW_HOVER,
  getButtonMotion,
  getCardFloatProps,
  getCardTiltProps,
  getEntranceVariants,
  workspaceStagger,
} from '../lib/workspaceMotion'

export default function RuleGuardPage() {
  const prefersReducedMotion = useReducedMotion()
  const { user } = useAuth()
  const demoMode = isDemoSession()
  const canEditRules = ['ADMIN', 'LEGAL'].includes(String(user?.role || '').trim().toUpperCase())

  const [contracts, setContracts] = useState([])
  const [activeContractId, setActiveContractId] = useState('')
  const [clauses, setClauses] = useState([])
  const [rules, setRules] = useState({
    paymentDaysMax: 45,
    liabilityCapRequired: true,
    noticeDaysMin: 30,
  })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const saveTimerRef = useRef(null)

  const loadInitial = useCallback(() => {
    setLoading(true)
    setLoadError('')
    return Promise.all([getContracts(), getPlaybookRules()])
      .then(([list, savedRules]) => {
        const safe = Array.isArray(list) ? list : []
        setContracts(safe)
        setRules(savedRules)
        setActiveContractId((prev) =>
          prev && safe.some((c) => String(c.id) === String(prev)) ? prev : safe[0]?.id || ''
        )
      })
      .catch((err) => setLoadError(err?.message || 'Could not load playbook rules.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    loadInitial()
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current)
    }
  }, [loadInitial])

  useEffect(() => {
    if (!activeContractId) return
    let active = true
    getClauses(activeContractId)
      .then((list) => {
        if (active) setClauses(list)
      })
      .catch((err) => {
        if (active) setLoadError(err?.message || 'Could not load clauses.')
      })
    return () => {
      active = false
    }
  }, [activeContractId])

  const evaluation = useMemo(() => evaluatePlaybookRules(clauses, rules), [clauses, rules])

  const persistRules = useCallback(
    async (nextRules) => {
      if (!canEditRules) return
      setSaving(true)
      setActionError('')
      try {
        const saved = await savePlaybookRules(nextRules)
        setRules(saved)
        setNotice('Playbook rules saved.')
      } catch (err) {
        setActionError(err?.message || 'Could not save playbook rules.')
      } finally {
        setSaving(false)
      }
    },
    [canEditRules, demoMode]
  )

  const handleRuleUpdate = (patch, immediate = false) => {
    if (!canEditRules) return
    const next = { ...rules, ...patch }
    setRules(next)
    setNotice('')
    setActionError('')

    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
    }

    if (immediate) {
      persistRules(next)
    } else {
      saveTimerRef.current = setTimeout(() => {
        persistRules(next)
      }, 400)
    }
  }

  const handleReset = async () => {
    if (!canEditRules) return
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
    }
    setSaving(true)
    setActionError('')
    try {
      const fresh = await resetPlaybookRules()
      setRules(fresh)
      setNotice('Playbook rules reset to defaults.')
    } catch (err) {
      setActionError(err?.message || 'Could not reset playbook rules.')
    } finally {
      setSaving(false)
    }
  }

  const entranceItem = getEntranceVariants(prefersReducedMotion)
  const buttonMotion = getButtonMotion(prefersReducedMotion)

  const summaryCards = [
    { label: 'Rules passed', value: evaluation.passedCount, subtitle: 'Compliant with playbook', icon: CheckCircle2 },
    { label: 'Rules failed', value: evaluation.failedCount, subtitle: 'Require negotiation', icon: XCircle },
    { label: 'Total checks', value: evaluation.totalCount, subtitle: 'Active playbook rules', icon: ShieldCheck },
  ]

  return (
    <motion.div variants={workspaceStagger} initial="hidden" animate="show" className="space-y-6 pb-12 sm:space-y-8 sm:pb-12">
      {/* Header */}
      <div className="flex flex-col gap-5 mb-6 border-b border-black/10 pb-6 sm:mb-8 sm:pb-8 md:flex-row md:items-end md:justify-between">
        <motion.div variants={entranceItem}>
          <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#880826]">
            Contract Lens
          </p>
          <h1 className="mt-1 font-['Instrument_Serif',serif] text-[clamp(2.25rem,8vw,3rem)] leading-[1.06] font-normal tracking-[-0.02em] text-[#0A0A0A]">
            RuleGuard
          </h1>
          <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
            Check incoming contracts against editable playbook rules.
          </p>
        </motion.div>

        <motion.div variants={entranceItem} className="relative w-full sm:w-72">
          <label htmlFor="ruleguard-contract" className="sr-only">
            Select contract
          </label>
          <select
            id="ruleguard-contract"
            value={activeContractId}
            onChange={(e) => setActiveContractId(e.target.value)}
            className="w-full appearance-none rounded-full border border-neutral-200 bg-neutral-50 py-2.5 pr-9 pl-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-[#141413] outline-none focus:border-[#880826] focus:bg-white"
          >
            {contracts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.type})
              </option>
            ))}
          </select>
          <ChevronDown
            size={15}
            strokeWidth={2}
            className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-neutral-500"
          />
        </motion.div>
      </div>

      <motion.div
        variants={entranceItem}
        className="mt-4 flex flex-wrap items-center justify-between gap-2"
      >
        <p className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium text-[#5C5B57]">
          <ShieldCheck size={13} strokeWidth={2} className="text-[#880826]" />
          Playbook active · Automated compliance checks enabled
        </p>

        {actionError ? (
          <span role="alert" className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#880826]">
            {actionError}
          </span>
        ) : saving ? (
          <span className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#5C5B57]">
            Saving...
          </span>
        ) : notice ? (
          <span className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-emerald-700">
            {notice}
          </span>
        ) : null}
      </motion.div>

      {/* Summary Cards */}
      <motion.div
        variants={entranceItem}
        className="grid grid-cols-1 gap-5 sm:gap-6 sm:grid-cols-3"
      >
        {summaryCards.map(({ label, value, subtitle, icon: Icon }, idx) => (
          <motion.div key={label} {...getCardFloatProps(idx, prefersReducedMotion)}>
            <motion.div
              {...getCardTiltProps(idx, prefersReducedMotion)}
              className="rounded-2xl border border-neutral-200 bg-neutral-50/85 p-5 sm:p-6 shadow-[0_8px_28px_-14px_rgba(0,0,0,0.12)]"
            >
              <div className="flex items-start justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#880826] shadow-sm">
                  <Icon size={18} strokeWidth={1.9} />
                </span>
                <span className="font-['Instrument_Serif',serif] text-4xl leading-none font-normal text-[#0A0A0A] tabular-nums">
                  {loading ? '—' : <CountUpNumber value={value} reduced={prefersReducedMotion} />}
                </span>
              </div>
              <p className="mt-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
                {label}
              </p>
              <p className="mt-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57]">
                {subtitle}
              </p>
            </motion.div>
          </motion.div>
        ))}
      </motion.div>

      {loading ? (
        <div className="mt-8 flex min-h-[280px] items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
          Evaluating playbook rules...
        </div>
      ) : loadError ? (
        <div className="mt-8 flex min-h-[280px] flex-col items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 text-center">
          <AlertCircle size={22} className="text-[#880826]" />
          <p className="mt-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
            {loadError}
          </p>
          <motion.button
            type="button"
            onClick={loadInitial}
            {...buttonMotion}
            className={`mt-4 rounded-full bg-[#880826] px-5 py-2 text-xs font-semibold text-white ${MAROON_GLOW_HOVER}`}
          >
            Retry
          </motion.button>
        </div>
      ) : (
        <motion.div
          variants={entranceItem}
          className="mt-8 grid grid-cols-1 gap-6 pb-4 xl:grid-cols-12 xl:items-start"
        >
          {/* Left: Editable Playbook Controls (normal document flow — scrolls cleanly with right panel) */}
          <section className="rounded-3xl border border-white/10 bg-[#0A0A0A] p-6 text-white shadow-[0_24px_60px_-20px_rgba(0,0,0,0.5)] xl:col-span-5">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <h2 className="font-['Instrument_Serif',serif] text-3xl font-normal text-white">
                  Playbook rules
                </h2>
                <p className="font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/55">
                  {canEditRules
                    ? 'Adjust limits to re-check live.'
                    : 'View-only mode · Legal & Admin manage rules.'}
                </p>
              </div>
              {canEditRules ? (
                <motion.button
                  type="button"
                  disabled={saving}
                  onClick={handleReset}
                  {...buttonMotion}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-white/80 hover:border-[#880826] hover:bg-[#880826] hover:text-white disabled:opacity-50"
                >
                  <RotateCcw size={12} strokeWidth={2} />
                  Reset
                </motion.button>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium text-white/75">
                  <Lock size={11} strokeWidth={2} />
                  Read-only
                </span>
              )}
            </div>

            <div className="mt-5 space-y-5">
              <div>
                <label
                  htmlFor="rule-payment-days"
                  className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold uppercase tracking-[0.14em] text-white/60"
                >
                  Payment days max
                </label>
                <div className="mt-2 flex items-center gap-3">
                  <input
                    id="rule-payment-days"
                    type="number"
                    min={1}
                    max={180}
                    disabled={!canEditRules}
                    value={rules.paymentDaysMax}
                    onChange={(e) => handleRuleUpdate({ paymentDaysMax: Number(e.target.value) })}
                    className="w-28 rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-2 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white outline-none focus:border-[#880826] disabled:cursor-not-allowed disabled:opacity-60"
                  />
                  <span className="font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/55">
                    days (default 45)
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 border-t border-white/10 pt-5">
                <div>
                  <p className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold uppercase tracking-[0.14em] text-white/60">
                    Liability cap required
                  </p>
                  <p className="mt-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] text-white/45">
                    Flag agreements missing an explicit cap
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={rules.liabilityCapRequired}
                  disabled={!canEditRules}
                  onClick={() =>
                    handleRuleUpdate({ liabilityCapRequired: !rules.liabilityCapRequired }, true)
                  }
                  className={`inline-flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                    rules.liabilityCapRequired
                      ? 'border-[#880826] bg-[#880826]'
                      : 'border-white/25 bg-white/10'
                  }`}
                >
                  <motion.span
                    layout={!prefersReducedMotion}
                    transition={LUXURY_SPRING}
                    className={`h-4 w-4 rounded-full bg-white ${
                      rules.liabilityCapRequired ? 'ml-auto' : 'mr-auto'
                    }`}
                  />
                </button>
              </div>

              <div className="border-t border-white/10 pt-5">
                <label
                  htmlFor="rule-notice-days"
                  className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold uppercase tracking-[0.14em] text-white/60"
                >
                  Notice days min
                </label>
                <div className="mt-2 flex items-center gap-3">
                  <input
                    id="rule-notice-days"
                    type="number"
                    min={0}
                    max={180}
                    disabled={!canEditRules}
                    value={rules.noticeDaysMin}
                    onChange={(e) => handleRuleUpdate({ noticeDaysMin: Number(e.target.value) })}
                    className="w-28 rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-2 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white outline-none focus:border-[#880826] disabled:cursor-not-allowed disabled:opacity-60"
                  />
                  <span className="font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/55">
                    days (default 30)
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Right: Pass / Fail List with Failing Clause */}
          <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-[0_8px_28px_-16px_rgba(0,0,0,0.08)] sm:p-6 xl:col-span-7">
            <h2 className="border-b border-neutral-200 pb-4 font-['Instrument_Serif',serif] text-2xl font-normal text-[#0A0A0A]">
              Rule check results
            </h2>

            <div className="mt-4 space-y-4">
              {evaluation.results.map((item) => (
                <article
                  key={item.id}
                  className={`rounded-2xl border p-5 ${
                    item.passed
                      ? 'border-emerald-200 bg-emerald-50/45'
                      : 'border-[#880826]/35 bg-[#880826]/[0.04]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      {item.passed ? (
                        <CheckCircle2 size={18} className="shrink-0 text-emerald-700" />
                      ) : (
                        <XCircle size={18} className="shrink-0 text-[#880826]" />
                      )}
                      <h3 className="font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
                        {item.label}
                      </h3>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.1em] ${
                        item.passed
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-[#880826] text-white'
                      }`}
                    >
                      {item.passed ? 'Pass' : 'Fail'}
                    </span>
                  </div>

                  <p className="mt-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57]">
                    {item.message}
                  </p>

                  {item.clause && !item.passed && (
                    <div className="mt-3 rounded-xl border border-[#880826]/20 bg-white p-3.5">
                      <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#880826]">
                        Failing clause · {item.clause.section} ({item.clause.title})
                      </p>
                      <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-xs leading-relaxed text-[#27272A]">
                        {item.clause.text}
                      </p>
                    </div>
                  )}
                </article>
              ))}
            </div>
          </section>
        </motion.div>
      )}
    </motion.div>
  )
}
