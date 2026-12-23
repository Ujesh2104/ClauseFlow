import { useCallback, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  AlertTriangle,
  ChevronDown,
  ShieldAlert,
  ShieldCheck,
  ShieldEllipsis,
} from 'lucide-react'
import { getContracts } from '../services/contracts'
import { getClauses } from '../services/clauses'
import { EASE_LUXURY, LUXURY_SPRING } from '../lib/motion'
import {
  CountUpNumber,
  MAROON_GLOW_HOVER,
  getButtonMotion,
  getCardFloatProps,
  getCardTiltProps,
  getEntranceVariants,
  workspaceStagger,
} from '../lib/workspaceMotion'

const RISK_LEVELS = ['All', 'High', 'Medium', 'Low']

function getRiskBadgeClasses(risk, inverted = false) {
  if (inverted) {
    return 'border-white/30 bg-white/15 text-white'
  }
  if (risk === 'High') return 'border-[#8B001C]/40 bg-[#8B001C]/15 text-[#8B001C]'
  if (risk === 'Medium') return 'border-amber-200 bg-amber-50 text-amber-800'
  return 'border-emerald-200 bg-emerald-50 text-emerald-800'
}

export default function RiskLensPage() {
  const prefersReducedMotion = useReducedMotion()

  const [contracts, setContracts] = useState([])
  const [activeContractId, setActiveContractId] = useState('')
  const [clauses, setClauses] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [riskFilter, setRiskFilter] = useState('All')
  const [selectedClauseId, setSelectedClauseId] = useState(null)

  const loadContracts = useCallback(() => {
    setLoading(true)
    setLoadError('')
    return getContracts()
      .then((list) => {
        const safe = Array.isArray(list) ? list : []
        setContracts(safe)
        setActiveContractId((prev) =>
          prev && safe.some((c) => c.id === prev) ? prev : safe[0]?.id || ''
        )
      })
      .catch(() => {
        setLoadError('Could not load contracts. Please try again.')
      })
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    loadContracts()
  }, [loadContracts])

  useEffect(() => {
    if (!activeContractId) {
      setClauses([])
      setSelectedClauseId(null)
      return
    }
    let active = true
    setLoading(true)
    getClauses(activeContractId)
      .then((list) => {
        if (!active) return
        setClauses(list)
        setSelectedClauseId(list[0]?.id || null)
      })
      .catch(() => {
        if (active) setLoadError('Could not load clause risk analysis.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [activeContractId])

  const activeContract = useMemo(
    () => contracts.find((c) => c.id === activeContractId) || null,
    [contracts, activeContractId]
  )

  const counts = useMemo(() => {
    return clauses.reduce(
      (acc, c) => {
        if (c.risk === 'High') acc.High += 1
        else if (c.risk === 'Medium') acc.Medium += 1
        else acc.Low += 1
        return acc
      },
      { High: 0, Medium: 0, Low: 0 }
    )
  }, [clauses])

  const overallScore = useMemo(() => {
    if (clauses.length === 0) return 0
    const penalty = counts.High * 28 + counts.Medium * 12 + counts.Low * 2
    return Math.max(0, Math.min(100, penalty))
  }, [clauses, counts])

  const filteredClauses = useMemo(() => {
    if (riskFilter === 'All') return clauses
    return clauses.filter((c) => c.risk === riskFilter)
  }, [clauses, riskFilter])

  const selectedClause = useMemo(
    () => clauses.find((c) => c.id === selectedClauseId) || filteredClauses[0] || null,
    [clauses, filteredClauses, selectedClauseId]
  )

  const entranceItem = getEntranceVariants(prefersReducedMotion)
  const buttonMotion = getButtonMotion(prefersReducedMotion)

  const summaryCards = [
    { id: 'High', label: 'High risk', subtitle: 'Immediate review needed', value: counts.High, icon: ShieldAlert },
    { id: 'Medium', label: 'Medium risk', subtitle: 'Check negotiation terms', value: counts.Medium, icon: AlertTriangle },
    { id: 'Low', label: 'Low risk', subtitle: 'Aligned with standard', value: counts.Low, icon: ShieldCheck },
  ]

  return (
    <motion.div variants={workspaceStagger} initial="hidden" animate="show" className="space-y-6 pb-10 sm:space-y-8 sm:pb-12">
      {/* Header */}
      <div className="flex flex-col gap-5 mb-6 border-b border-black/10 pb-6 sm:mb-8 sm:pb-8 md:flex-row md:items-end md:justify-between">
        <motion.div variants={entranceItem}>
          <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8B001C]">
            Contract Lens
          </p>
          <h1 className="mt-1 font-['Instrument_Serif',serif] text-[clamp(2.25rem,8vw,3rem)] leading-[1.06] font-normal tracking-[-0.02em] text-[#0A0A0A]">
            RiskLens
          </h1>
          <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
            Inspect High, Medium, and Low risk clauses with clear review reasoning.
          </p>
        </motion.div>

        <motion.div variants={entranceItem} className="relative w-full sm:w-72">
          <label htmlFor="risklens-contract" className="sr-only">
            Select contract
          </label>
          <select
            id="risklens-contract"
            value={activeContractId}
            onChange={(e) => setActiveContractId(e.target.value)}
            disabled={contracts.length === 0}
            className="w-full appearance-none rounded-full border border-neutral-200 bg-neutral-50 py-2.5 pr-9 pl-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-[#141413] outline-none focus:border-[#8B001C] focus:bg-white disabled:opacity-50"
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

      {/* Demo mode banner */}
      <motion.p
        variants={entranceItem}
        className="mt-4 inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium text-[#5C5B57]"
      >
        <ShieldEllipsis size={13} strokeWidth={2} className="text-[#8B001C]" />
        Demo mode · Sample clause risk ratings from local contract data
      </motion.p>

      {/* 3 Risk Summary Cards */}
      <motion.div
        variants={entranceItem}
        className="grid grid-cols-1 gap-5 sm:gap-6 sm:grid-cols-3"
      >
        {summaryCards.map(({ id, label, subtitle, value, icon: Icon }, idx) => {
          const isActive = riskFilter === id
          return (
            <motion.div key={id} {...getCardFloatProps(idx, prefersReducedMotion)}>
              <motion.button
                type="button"
                onClick={() => setRiskFilter((prev) => (prev === id ? 'All' : id))}
                aria-pressed={isActive}
                {...getCardTiltProps(idx, prefersReducedMotion)}
                className={`group w-full rounded-2xl border p-5 text-left shadow-[0_8px_28px_-14px_rgba(0,0,0,0.12)] transition-colors duration-300 ${
                  isActive
                    ? 'border-[#8B001C] bg-[#8B001C] text-white'
                    : 'border-neutral-200 bg-neutral-50/85 text-[#0A0A0A] hover:border-[#8B001C] hover:bg-[#8B001C] hover:text-white'
                }`}
              >
                <div className="flex items-start justify-between">
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors duration-300 ${
                      isActive
                        ? 'bg-white/15 text-white'
                        : 'bg-white text-[#8B001C] shadow-sm group-hover:bg-white/15 group-hover:text-white'
                    }`}
                  >
                    <Icon size={18} strokeWidth={1.9} />
                  </span>
                  <span className="font-['Instrument_Serif',serif] text-4xl leading-none font-normal tabular-nums">
                    {loading ? '—' : <CountUpNumber value={value} reduced={prefersReducedMotion} />}
                  </span>
                </div>
                <p className="mt-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold">
                  {label}
                </p>
                <p
                  className={`mt-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs ${
                    isActive ? 'text-white/80' : 'text-[#5C5B57] group-hover:text-white/80'
                  }`}
                >
                  {subtitle}
                </p>
              </motion.button>
            </motion.div>
          )
        })}
      </motion.div>

      {/* Main Content */}
      {loading ? (
        <div className="mt-8 flex min-h-[320px] items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
          Analyzing clauses...
        </div>
      ) : loadError ? (
        <div className="mt-8 flex min-h-[320px] flex-col items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 text-center">
          <AlertCircle size={22} className="text-[#8B001C]" />
          <p className="mt-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
            {loadError}
          </p>
          <motion.button
            type="button"
            onClick={loadContracts}
            {...buttonMotion}
            className={`mt-4 rounded-full bg-[#8B001C] px-5 py-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-white ${MAROON_GLOW_HOVER}`}
          >
            Retry
          </motion.button>
        </div>
      ) : (
        <motion.div
          variants={entranceItem}
          className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start"
        >
          {/* Left: Filtered Clause List */}
          <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-[0_8px_28px_-16px_rgba(0,0,0,0.08)] sm:p-6 xl:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 pb-4">
              <h2 className="font-['Instrument_Serif',serif] text-2xl font-normal text-[#0A0A0A]">
                Clause breakdown
              </h2>
              <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter by risk level">
                {RISK_LEVELS.map((level) => {
                  const isActive = riskFilter === level
                  return (
                    <button
                      key={level}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setRiskFilter(level)}
                      className={`relative rounded-full px-3.5 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold transition-colors ${
                        isActive ? 'text-white' : 'text-[#5C5B57] hover:bg-neutral-100 hover:text-[#0A0A0A]'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="risklens-filter-pill"
                          transition={LUXURY_SPRING}
                          className="pointer-events-none absolute inset-0 rounded-full bg-[#8B001C]"
                        />
                      )}
                      <span className="relative z-10">{level}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {filteredClauses.length === 0 ? (
              <p className="py-12 text-center font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
                No {riskFilter.toLowerCase()} risk clauses in this contract.
              </p>
            ) : (
              <div className="mt-4 flex flex-col gap-3">
                {filteredClauses.map((clause) => {
                  const isSelected = selectedClause?.id === clause.id
                  return (
                    <button
                      key={clause.id}
                      type="button"
                      onClick={() => setSelectedClauseId(clause.id)}
                      aria-pressed={isSelected}
                      className={`relative flex w-full flex-col gap-2 rounded-2xl border p-4 text-left transition-colors duration-200 ${
                        isSelected
                          ? 'border-[#8B001C] text-white'
                          : 'border-neutral-200 bg-neutral-50/75 text-[#0A0A0A] hover:border-[#8B001C]'
                      }`}
                    >
                      {isSelected && (
                        <motion.span
                          layoutId="risklens-active-clause"
                          transition={LUXURY_SPRING}
                          className="pointer-events-none absolute inset-0 rounded-2xl bg-[#8B001C]"
                        />
                      )}
                      <div className="relative z-10 flex items-center justify-between gap-2">
                        <span
                          className={`font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.14em] ${
                            isSelected ? 'text-white/75' : 'text-[#5C5B57]'
                          }`}
                        >
                          {clause.section}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold ${getRiskBadgeClasses(
                            clause.risk,
                            isSelected
                          )}`}
                        >
                          {clause.risk}
                        </span>
                      </div>
                      <h3 className="relative z-10 font-['Instrument_Serif',serif] text-2xl leading-tight font-normal">
                        {clause.title}
                      </h3>
                      <p
                        className={`relative z-10 font-['Plus_Jakarta_Sans',sans-serif] text-xs leading-relaxed ${
                          isSelected ? 'text-white/85' : 'text-[#5C5B57]'
                        }`}
                      >
                        {clause.reason}
                      </p>
                    </button>
                  )
                })}
              </div>
            )}
          </section>

          {/* Right: Solid Black Score & Selected Clause Panel */}
          <aside className="rounded-3xl border border-white/10 bg-[#0A0A0A] p-6 text-white shadow-[0_24px_60px_-20px_rgba(0,0,0,0.5)] sm:p-7 xl:col-span-5">
            <div className="border-b border-white/10 pb-5">
              <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[#FF8A9E]">
                Overall risk score (higher = riskier)
              </p>
              <div className="mt-2 flex items-baseline justify-between gap-3">
                <span className="font-['Instrument_Serif',serif] text-6xl leading-none font-normal text-white tabular-nums">
                  <CountUpNumber value={overallScore} reduced={prefersReducedMotion} />
                </span>
                <span className="font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/55">
                  / 100 risk index · {activeContract?.name}
                </span>
              </div>
              <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-white/10">
                <motion.div
                  initial={false}
                  animate={{ scaleX: overallScore / 100 }}
                  transition={{ duration: 0.6, ease: EASE_LUXURY }}
                  className="h-full origin-left rounded-full bg-[#B80025]"
                />
              </div>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              {selectedClause && (
                <motion.div
                  key={selectedClause.id}
                  initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.24, ease: EASE_LUXURY }}
                  className="mt-5"
                >
                  <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.16em] text-white/50">
                    {selectedClause.section} · {selectedClause.risk} risk
                  </p>
                  <h3 className="mt-1.5 font-['Instrument_Serif',serif] text-3xl font-normal text-white">
                    {selectedClause.title}
                  </h3>
                  <p className="mt-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm leading-relaxed text-white/85">
                    {selectedClause.text}
                  </p>
                  <p className="mt-4 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#FF8A9E]">
                    Why it was flagged
                  </p>
                  <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm leading-relaxed text-white/70">
                    {selectedClause.reason}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </aside>
        </motion.div>
      )}
    </motion.div>
  )
}
