import { useCallback, useEffect, useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  Activity,
  AlertCircle,
  ChevronDown,
  Download,
  ShieldAlert,
  ShieldCheck,
  ShieldEllipsis,
  XCircle,
} from 'lucide-react'
import { getContracts } from '../services/contracts'
import { getClauses, getPlaybookRules } from '../services/clauses'
import { calculatePulseScore } from '../utils/pulseScore'
import { generateClauseFlowPdf } from '../utils/pdfReport'
import { formatDate } from '../utils/formatDate'
import { EASE_LUXURY } from '../lib/motion'
import {
  CountUpNumber,
  MAROON_GLOW_HOVER,
  getButtonMotion,
  getCardFloatProps,
  getCardTiltProps,
  getEntranceVariants,
  workspaceStagger,
} from '../lib/workspaceMotion'

export default function PulseScorePage() {
  const prefersReducedMotion = useReducedMotion()

  const [contracts, setContracts] = useState([])
  const [activeId, setActiveId] = useState('')
  const [clauses, setClauses] = useState([])
  const [rules, setRules] = useState({})
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [pdfBusy, setPdfBusy] = useState(false)
  const [pdfError, setPdfError] = useState('')

  const loadInitial = useCallback(() => {
    setLoading(true)
    setLoadError('')
    return Promise.all([getContracts(), getPlaybookRules()])
      .then(([list, savedRules]) => {
        const safe = Array.isArray(list) ? list : []
        setContracts(safe)
        setRules(savedRules)
        setActiveId((prev) => (prev && safe.some((c) => c.id === prev) ? prev : safe[0]?.id || ''))
      })
      .catch(() => setLoadError('Could not load contract health data.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    loadInitial()
  }, [loadInitial])

  useEffect(() => {
    if (!activeId) return
    let active = true
    getClauses(activeId)
      .then((list) => {
        if (active) setClauses(list)
      })
      .catch(() => {
        if (active) setLoadError('Could not load clauses for scoring.')
      })
    return () => {
      active = false
    }
  }, [activeId])

  const activeContract = useMemo(
    () => contracts.find((c) => c.id === activeId) || null,
    [contracts, activeId]
  )

  const pulse = useMemo(
    () => calculatePulseScore({ contract: activeContract, clauses, rules }),
    [activeContract, clauses, rules]
  )

  const handleDownloadPdf = async () => {
    if (!activeContract) return
    setPdfBusy(true)
    setPdfError('')
    try {
      await generateClauseFlowPdf({
        title: `PulseScore Report — ${activeContract.name}`,
        subtitle:
          'Formula: start at 100, minus 15 per failed playbook rule, minus 10 per High-risk clause, minus 15 if expiring within 30 days (minimum 0).',
        filenameSlug: 'pulsescore',
        summaryPairs: [
          { label: 'Contract', value: activeContract.name },
          { label: 'Counterparty', value: activeContract.counterparty },
          { label: 'Type / Status', value: `${activeContract.type} · ${activeContract.status}` },
          { label: 'Expiry Date', value: formatDate(activeContract.expiryDate) },
          { label: 'Health Score (higher = better)', value: `${pulse.score} / 100 (${pulse.label})` },
          { label: 'Failed Rules', value: String(pulse.failedRuleCount) },
          { label: 'High-Risk Clauses', value: String(pulse.highRiskCount) },
        ],
        tables: [
          {
            heading: 'Score Breakdown & Reasons',
            head: [['Category', 'Reason', 'Impact', 'Detail']],
            body:
              pulse.deductions.length > 0
                ? pulse.deductions.map((d) => [d.category, d.label, `${d.points}`, d.detail])
                : [['Starting score', 'No deductions applied', '0', 'Contract satisfies all checks.']],
          },
        ],
      })
    } catch {
      setPdfError('Could not generate PDF report. Please try again.')
    } finally {
      setPdfBusy(false)
    }
  }

  const entranceItem = getEntranceVariants(prefersReducedMotion)
  const buttonMotion = getButtonMotion(prefersReducedMotion)
  const radius = 64
  const circumference = 2 * Math.PI * radius
  const strokeOffset = circumference * (1 - pulse.score / 100)

  const summaryCards = [
    { label: 'Health score', value: pulse.score, subtitle: pulse.label, icon: Activity },
    { label: 'Failed rules', value: pulse.failedRuleCount, subtitle: '-15 pts each', icon: XCircle },
    { label: 'High-risk clauses', value: pulse.highRiskCount, subtitle: '-10 pts each', icon: ShieldAlert },
  ]

  return (
    <motion.div variants={workspaceStagger} initial="hidden" animate="show" className="space-y-6 pb-10 sm:space-y-8 sm:pb-12">
      {/* Header */}
      <div className="flex flex-col gap-5 mb-6 border-b border-black/10 pb-6 sm:mb-8 sm:pb-8 md:flex-row md:items-end md:justify-between">
        <motion.div variants={entranceItem}>
          <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8B001C]">
            Contract Pulse
          </p>
          <h1 className="mt-1 font-['Instrument_Serif',serif] text-[clamp(2.25rem,8vw,3rem)] leading-[1.06] font-normal tracking-[-0.02em] text-[#0A0A0A]">
            PulseScore
          </h1>
          <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
            Transparent 0–100 health score (higher = better) built from rules, risk, and expiry.
          </p>
        </motion.div>

        <motion.div variants={entranceItem} className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative w-full sm:w-64">
            <select
              aria-label="Select contract"
              value={activeId}
              onChange={(e) => setActiveId(e.target.value)}
              className="w-full appearance-none rounded-full border border-neutral-200 bg-neutral-50 py-2.5 pr-9 pl-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-[#141413] outline-none focus:border-[#8B001C] focus:bg-white"
            >
              {contracts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.type})
                </option>
              ))}
            </select>
            <ChevronDown size={15} className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-neutral-500" />
          </div>

          <motion.button
            type="button"
            disabled={loading || pdfBusy || !activeContract}
            onClick={handleDownloadPdf}
            {...(!pdfBusy ? buttonMotion : {})}
            className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#8B001C] px-5 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white hover:bg-[#0A0A0A] disabled:opacity-45 ${MAROON_GLOW_HOVER}`}
          >
            <Download size={15} />
            <span>{pdfBusy ? 'Generating...' : 'Download PDF'}</span>
          </motion.button>
        </motion.div>
      </div>

      <motion.div variants={entranceItem} className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium text-[#5C5B57]">
          <ShieldEllipsis size={13} className="text-[#8B001C]" />
          Demo mode · Start 100, -15 failed rule, -10 high-risk clause, -15 expiring ≤ 30d
        </p>
        {pdfError && (
          <span role="alert" className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#8B001C]">
            {pdfError}
          </span>
        )}
      </motion.div>

      {/* 3 Summary Cards */}
      <motion.div variants={entranceItem} className="grid grid-cols-1 gap-5 sm:gap-6 sm:grid-cols-3">
        {summaryCards.map(({ label, value, subtitle, icon: Icon }, idx) => (
          <motion.div key={label} {...getCardFloatProps(idx, prefersReducedMotion)}>
            <motion.div
              {...getCardTiltProps(idx, prefersReducedMotion)}
              className="rounded-2xl border border-neutral-200 bg-neutral-50/85 p-5 sm:p-6 shadow-[0_8px_28px_-14px_rgba(0,0,0,0.12)]"
            >
              <div className="flex items-start justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#8B001C] shadow-sm">
                  <Icon size={18} />
                </span>
                <span className="font-['Instrument_Serif',serif] text-4xl leading-none text-[#0A0A0A] tabular-nums">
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
        <div className="mt-8 flex min-h-[300px] items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
          Calculating health score...
        </div>
      ) : loadError ? (
        <div className="mt-8 flex min-h-[280px] flex-col items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 text-center">
          <AlertCircle size={22} className="text-[#8B001C]" />
          <p className="mt-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold">{loadError}</p>
          <button
            type="button"
            onClick={loadInitial}
            className="mt-4 rounded-full bg-[#8B001C] px-5 py-2 text-xs font-semibold text-white"
          >
            Retry
          </button>
        </div>
      ) : (
        <motion.div
          variants={entranceItem}
          className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start"
        >
          {/* Left: Solid Black Score Ring */}
          <aside className="flex flex-col items-center rounded-3xl border border-white/10 bg-[#0A0A0A] p-7 text-center text-white shadow-[0_24px_60px_-20px_rgba(0,0,0,0.5)] xl:col-span-5">
            <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[#FF8A9E]">
              {activeContract?.name}
            </p>
            <div className="relative my-6 h-44 w-44">
              <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90">
                <circle
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth="12"
                />
                <motion.circle
                  cx="80"
                  cy="80"
                  r={radius}
                  fill="none"
                  stroke={pulse.score >= 80 ? '#34D399' : pulse.score >= 60 ? '#FBBF24' : '#B80025'}
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  initial={prefersReducedMotion ? false : { strokeDashoffset: circumference }}
                  animate={{ strokeDashoffset: strokeOffset }}
                  transition={{ duration: 0.75, ease: EASE_LUXURY }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-['Instrument_Serif',serif] text-6xl leading-none text-white tabular-nums">
                  <CountUpNumber value={pulse.score} reduced={prefersReducedMotion} />
                </span>
                <span className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.14em] text-white/60">
                  {pulse.label}
                </span>
              </div>
            </div>
            <div className="w-full space-y-2 border-t border-white/10 pt-4 text-left font-['Plus_Jakarta_Sans',sans-serif] text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-white/50">Counterparty</span>
                <span className="font-medium text-white">{activeContract?.counterparty}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-white/50">Status</span>
                <span className="font-medium text-white">{activeContract?.status}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-white/50">Expiry date</span>
                <span className="font-medium text-white tabular-nums">
                  {formatDate(activeContract?.expiryDate)}
                </span>
              </div>
            </div>
          </aside>

          {/* Right: Score Deductions / Reasons */}
          <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-[0_8px_28px_-16px_rgba(0,0,0,0.08)] sm:p-6 xl:col-span-7">
            <div className="flex items-center justify-between border-b border-neutral-200 pb-4">
              <h2 className="font-['Instrument_Serif',serif] text-2xl font-normal text-[#0A0A0A]">
                Why this score
              </h2>
              <span className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#5C5B57] tabular-nums">
                Base 100 → {pulse.score}
              </span>
            </div>

            {pulse.deductions.length === 0 ? (
              <div className="flex flex-col items-center py-12 text-center">
                <ShieldCheck size={28} className="text-emerald-600" />
                <p className="mt-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
                  No deductions — full health score
                </p>
              </div>
            ) : (
              <ul className="mt-4 space-y-3">
                {pulse.deductions.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-2xl border border-[#8B001C]/25 bg-[#8B001C]/[0.04] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#8B001C]">
                          {item.category}
                        </p>
                        <h3 className="mt-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
                          {item.label}
                        </h3>
                      </div>
                      <span className="rounded-full bg-[#8B001C] px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-bold text-white tabular-nums">
                        {item.points}
                      </span>
                    </div>
                    <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57]">
                      {item.detail}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </motion.div>
      )}
    </motion.div>
  )
}
