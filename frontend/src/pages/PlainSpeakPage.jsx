import { useCallback, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { AlertCircle, BookOpenText, ChevronDown, ShieldEllipsis } from 'lucide-react'
import { getContracts } from '../services/contracts'
import { getClauses } from '../services/clauses'
import { EASE_LUXURY, LUXURY_SPRING } from '../lib/motion'
import {
  MAROON_GLOW_HOVER,
  getButtonMotion,
  getEntranceVariants,
  workspaceStagger,
} from '../lib/workspaceMotion'

export default function PlainSpeakPage() {
  const prefersReducedMotion = useReducedMotion()

  const [contracts, setContracts] = useState([])
  const [activeContractId, setActiveContractId] = useState('')
  const [clauses, setClauses] = useState([])
  const [selectedClauseId, setSelectedClauseId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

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
      .catch(() => setLoadError('Could not load contracts.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    loadContracts()
  }, [loadContracts])

  useEffect(() => {
    if (!activeContractId) return
    let active = true
    setLoading(true)
    getClauses(activeContractId)
      .then((list) => {
        if (!active) return
        setClauses(list)
        setSelectedClauseId(list[0]?.id || null)
      })
      .catch(() => {
        if (active) setLoadError('Could not load clauses.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [activeContractId])

  const selectedClause = useMemo(
    () => clauses.find((c) => c.id === selectedClauseId) || clauses[0] || null,
    [clauses, selectedClauseId]
  )

  const entranceItem = getEntranceVariants(prefersReducedMotion)
  const buttonMotion = getButtonMotion(prefersReducedMotion)

  return (
    <motion.div variants={workspaceStagger} initial="hidden" animate="show" className="space-y-6 pb-10 sm:space-y-8 sm:pb-12">
      {/* Header */}
      <div className="flex flex-col gap-5 mb-6 border-b border-black/10 pb-6 sm:mb-8 sm:pb-8 md:flex-row md:items-end md:justify-between">
        <motion.div variants={entranceItem}>
          <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8B001C]">
            Contract Lens
          </p>
          <h1 className="mt-1 font-['Instrument_Serif',serif] text-[clamp(2.25rem,8vw,3rem)] leading-[1.06] font-normal tracking-[-0.02em] text-[#0A0A0A]">
            PlainSpeak
          </h1>
          <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
            Click any clause to read its clear, plain-English meaning.
          </p>
        </motion.div>

        <motion.div variants={entranceItem} className="relative w-full sm:w-72">
          <label htmlFor="plainspeak-contract" className="sr-only">
            Select contract
          </label>
          <select
            id="plainspeak-contract"
            value={activeContractId}
            onChange={(e) => setActiveContractId(e.target.value)}
            className="w-full appearance-none rounded-full border border-neutral-200 bg-neutral-50 py-2.5 pr-9 pl-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-[#141413] outline-none focus:border-[#8B001C] focus:bg-white"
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

      <motion.p
        variants={entranceItem}
        className="mt-4 inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium text-[#5C5B57]"
      >
        <ShieldEllipsis size={13} strokeWidth={2} className="text-[#8B001C]" />
        Demo mode · Pre-written plain-English explanations (no external AI calls)
      </motion.p>

      {loading ? (
        <div className="mt-8 flex min-h-[320px] items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
          Loading clauses...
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
            className={`mt-4 rounded-full bg-[#8B001C] px-5 py-2 text-xs font-semibold text-white ${MAROON_GLOW_HOVER}`}
          >
            Retry
          </motion.button>
        </div>
      ) : clauses.length === 0 ? (
        <div className="mt-8 flex min-h-[320px] items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
          No clauses available for this contract.
        </div>
      ) : (
        <motion.div
          variants={entranceItem}
          className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start"
        >
          {/* Left: Clickable Legal Clauses */}
          <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-[0_8px_28px_-16px_rgba(0,0,0,0.08)] sm:p-6 xl:col-span-6">
            <h2 className="border-b border-neutral-200 pb-4 font-['Instrument_Serif',serif] text-2xl font-normal text-[#0A0A0A]">
              Contract clauses
            </h2>

            <div className="mt-4 space-y-3">
              {clauses.map((clause) => {
                const isSelected = selectedClause?.id === clause.id
                return (
                  <button
                    key={clause.id}
                    type="button"
                    onClick={() => setSelectedClauseId(clause.id)}
                    aria-pressed={isSelected}
                    className={`relative flex w-full flex-col gap-1.5 rounded-2xl border p-4 text-left transition-colors duration-200 ${
                      isSelected
                        ? 'border-[#8B001C] text-white'
                        : 'border-neutral-200 bg-neutral-50/75 text-[#0A0A0A] hover:border-[#8B001C]'
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="plainspeak-active-clause"
                        transition={LUXURY_SPRING}
                        className="pointer-events-none absolute inset-0 rounded-2xl bg-[#8B001C]"
                      />
                    )}
                    <span
                      className={`relative z-10 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.14em] ${
                        isSelected ? 'text-white/75' : 'text-[#5C5B57]'
                      }`}
                    >
                      {clause.section}
                    </span>
                    <h3 className="relative z-10 font-['Instrument_Serif',serif] text-2xl leading-tight font-normal">
                      {clause.title}
                    </h3>
                    <p
                      className={`relative z-10 line-clamp-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs ${
                        isSelected ? 'text-white/85' : 'text-[#5C5B57]'
                      }`}
                    >
                      {clause.text}
                    </p>
                  </button>
                )
              })}
            </div>
          </section>

          {/* Right: Black Plain-English Explanation Panel */}
          <aside className="rounded-3xl border border-white/10 bg-[#0A0A0A] p-6 text-white shadow-[0_24px_60px_-20px_rgba(0,0,0,0.5)] sm:p-8 xl:col-span-6">
            <AnimatePresence mode="wait" initial={false}>
              {selectedClause && (
                <motion.div
                  key={selectedClause.id}
                  initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.25, ease: EASE_LUXURY }}
                >
                  <div className="flex items-center gap-2 text-[#FF8A9E]">
                    <BookOpenText size={15} strokeWidth={2} />
                    <span className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.18em]">
                      Plain English · {selectedClause.section}
                    </span>
                  </div>
                  <h2 className="mt-2 font-['Instrument_Serif',serif] text-3xl font-normal text-white sm:text-4xl">
                    {selectedClause.title}
                  </h2>

                  <div className="mt-6 rounded-2xl border border-[#8B001C]/45 bg-[#8B001C]/20 p-5">
                    <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.16em] text-white/70">
                      Simple meaning
                    </p>
                    <p className="mt-2 font-['Plus_Jakarta_Sans',sans-serif] text-base leading-relaxed text-white">
                      {selectedClause.plainExplanation}
                    </p>
                  </div>

                  <div className="mt-6 border-t border-white/10 pt-5">
                    <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.16em] text-white/50">
                      Original legal wording
                    </p>
                    <p className="mt-2 rounded-2xl border border-white/10 bg-white/[0.04] p-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm leading-relaxed text-white/75">
                      “{selectedClause.text}”
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </aside>
        </motion.div>
      )}
    </motion.div>
  )
}
