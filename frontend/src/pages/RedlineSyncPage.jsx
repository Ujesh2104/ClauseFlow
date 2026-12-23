import { useCallback, useEffect, useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  Check,
  ChevronDown,
  FileDiff,
  RotateCcw,
  ShieldEllipsis,
  X,
} from 'lucide-react'
import { getContracts } from '../services/contracts'
import { getVersions } from '../services/versions'
import { alignClausePairs } from '../utils/diffWords'
import {
  MAROON_GLOW_HOVER,
  getButtonMotion,
  getEntranceVariants,
  workspaceStagger,
} from '../lib/workspaceMotion'

export default function RedlineSyncPage() {
  const prefersReducedMotion = useReducedMotion()

  const [contracts, setContracts] = useState([])
  const [activeContractId, setActiveContractId] = useState('')
  const [versions, setVersions] = useState([])
  const [fromId, setFromId] = useState('')
  const [toId, setToId] = useState('')
  const [decisions, setDecisions] = useState({}) // { [clauseId]: 'accepted' | 'rejected' }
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
    getVersions(activeContractId)
      .then((list) => {
        if (!active) return
        const sorted = [...list].sort((a, b) => (a.number || 0) - (b.number || 0))
        setVersions(sorted)
        const latest = sorted[sorted.length - 1]
        const prev = sorted.length > 1 ? sorted[sorted.length - 2] : sorted[0]
        setFromId(prev?.id || '')
        setToId(latest?.id || '')
        setDecisions({})
      })
      .catch(() => {
        if (active) setLoadError('Could not load versions.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [activeContractId])

  const fromVersion = useMemo(() => versions.find((v) => v.id === fromId) || null, [versions, fromId])
  const toVersion = useMemo(() => versions.find((v) => v.id === toId) || null, [versions, toId])

  const pairs = useMemo(() => {
    if (!fromVersion || !toVersion) return []
    return alignClausePairs(fromVersion.clauses, toVersion.clauses)
  }, [fromVersion, toVersion])

  const changedPairs = useMemo(() => pairs.filter((p) => p.hasChanges), [pairs])

  const handleDecision = (clauseId, choice) => {
    setDecisions((prev) => ({ ...prev, [clauseId]: choice }))
  }

  const handleResetDecisions = () => setDecisions({})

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
            RedlineSync
          </h1>
          <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
            Review each change and see the final wording.
          </p>
        </motion.div>

        <motion.div variants={entranceItem} className="relative w-full sm:w-72">
          <label htmlFor="redlinesync-contract" className="sr-only">
            Select contract
          </label>
          <select
            id="redlinesync-contract"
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

      {/* Controls Bar */}
      <motion.div
        variants={entranceItem}
        className="mt-4 flex flex-wrap items-center justify-between gap-3"
      >
        <p className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium text-[#5C5B57]">
          <ShieldEllipsis size={13} strokeWidth={2} className="text-[#8B001C]" />
          Demo mode · Changes reset on refresh
        </p>

        {versions.length >= 2 && (
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <select
                aria-label="From version"
                value={fromId}
                onChange={(e) => {
                  setFromId(e.target.value)
                  setDecisions({})
                }}
                className="appearance-none rounded-full border border-neutral-200 bg-neutral-50 py-1.5 pr-8 pl-3.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#141413] outline-none focus:border-[#8B001C]"
              >
                {versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    From: {v.version}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={13}
                className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-neutral-500"
              />
            </div>
            <div className="relative">
              <select
                aria-label="To version"
                value={toId}
                onChange={(e) => {
                  setToId(e.target.value)
                  setDecisions({})
                }}
                className="appearance-none rounded-full border border-neutral-200 bg-neutral-50 py-1.5 pr-8 pl-3.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#141413] outline-none focus:border-[#8B001C]"
              >
                {versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    To: {v.version}
                  </option>
                ))}
              </select>
              <ChevronDown
                size={13}
                className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-neutral-500"
              />
            </div>
            <button
              type="button"
              onClick={handleResetDecisions}
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3.5 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-[#141413] hover:border-[#8B001C] hover:text-[#8B001C]"
            >
              <RotateCcw size={12} strokeWidth={2} />
              Reset
            </button>
          </div>
        )}
      </motion.div>

      {loading ? (
        <div className="mt-8 flex min-h-[320px] items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
          Comparing versions...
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
      ) : versions.length < 2 || changedPairs.length === 0 ? (
        <div className="mt-8 flex min-h-[280px] flex-col items-center justify-center rounded-3xl border border-dashed border-neutral-300 bg-neutral-50 text-center">
          <FileDiff size={22} className="text-neutral-400" />
          <p className="mt-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
            No differences to review
          </p>
          <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57]">
            Choose two distinct versions to accept or reject changes.
          </p>
        </div>
      ) : (
        <motion.div
          variants={entranceItem}
          className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start"
        >
          {/* Left: Redline Decision Cards */}
          <section className="space-y-4 xl:col-span-7">
            {changedPairs.map((pair) => {
              const choice = decisions[pair.id] || 'pending'
              return (
                <article
                  key={pair.id}
                  className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-[0_8px_28px_-16px_rgba(0,0,0,0.08)] sm:p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 pb-3">
                    <h2 className="font-['Instrument_Serif',serif] text-2xl font-normal text-[#0A0A0A]">
                      {pair.title}
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.1em] ${
                        choice === 'accepted'
                          ? 'bg-emerald-100 text-emerald-800'
                          : choice === 'rejected'
                            ? 'bg-[#8B001C]/15 text-[#8B001C]'
                            : 'bg-neutral-100 text-neutral-600'
                      }`}
                    >
                      {choice === 'accepted'
                        ? 'Accepted'
                        : choice === 'rejected'
                          ? 'Rejected'
                          : 'Pending'}
                    </span>
                  </div>

                  <p className="mt-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm leading-relaxed text-[#27272A]">
                    {pair.tokens.map((tok, idx) => {
                      if (tok.type === 'removed') {
                        return (
                          <span
                            key={idx}
                            className="rounded bg-neutral-200 px-0.5 text-neutral-500 line-through decoration-[#8B001C] decoration-2"
                          >
                            {tok.text}
                          </span>
                        )
                      }
                      if (tok.type === 'added') {
                        return (
                          <mark
                            key={idx}
                            className="rounded bg-[#8B001C]/15 px-1 font-medium text-[#8B001C]"
                          >
                            {tok.text}
                          </mark>
                        )
                      }
                      return <span key={idx}>{tok.text}</span>
                    })}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <motion.button
                      type="button"
                      onClick={() => handleDecision(pair.id, 'accepted')}
                      {...buttonMotion}
                      className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold transition-colors ${
                        choice === 'accepted'
                          ? 'bg-emerald-700 text-white'
                          : 'border border-neutral-200 bg-neutral-50 text-[#141413] hover:border-emerald-700 hover:bg-emerald-700 hover:text-white'
                      }`}
                    >
                      <Check size={13} strokeWidth={2.3} />
                      Accept
                    </motion.button>
                    <motion.button
                      type="button"
                      onClick={() => handleDecision(pair.id, 'rejected')}
                      {...buttonMotion}
                      className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold transition-colors ${
                        choice === 'rejected'
                          ? 'bg-[#8B001C] text-white'
                          : 'border border-neutral-200 bg-neutral-50 text-[#141413] hover:border-[#8B001C] hover:bg-[#8B001C] hover:text-white'
                      }`}
                    >
                      <X size={13} strokeWidth={2.3} />
                      Reject
                    </motion.button>
                  </div>
                </article>
              )
            })}
          </section>

          {/* Right: Solid Black Clean Result Preview */}
          <aside className="rounded-3xl border border-white/10 bg-[#0A0A0A] p-6 text-white shadow-[0_24px_60px_-20px_rgba(0,0,0,0.5)] xl:sticky xl:top-6 xl:col-span-5">
            <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[#FF8A9E]">
              Preview
            </p>
            <h2 className="mt-1 font-['Instrument_Serif',serif] text-3xl font-normal text-white">
              Final agreement wording
            </h2>
            <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/55">
              Accepted changes use version {toVersion?.number ?? toVersion?.version}. All others keep version {fromVersion?.number ?? fromVersion?.version}.
            </p>

            <div className="mt-5 space-y-4 border-t border-white/10 pt-5">
              {pairs.map((pair) => {
                const choice = decisions[pair.id] || 'pending'
                const finalText = choice === 'accepted' ? pair.toText : pair.fromText
                const sourceNum =
                  choice === 'accepted'
                    ? toVersion?.number ?? toVersion?.version
                    : fromVersion?.number ?? fromVersion?.version
                return (
                  <div
                    key={`preview-${pair.id}`}
                    className="rounded-2xl border border-white/10 bg-white/[0.04] p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-white">
                        {pair.title}
                      </h3>
                      <span className="font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-medium uppercase tracking-[0.12em] text-white/50">
                        From version {sourceNum}
                      </span>
                    </div>
                    <p className="mt-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs leading-relaxed text-white/80">
                      {finalText || '—'}
                    </p>
                  </div>
                )
              })}
            </div>
          </aside>
        </motion.div>
      )}
    </motion.div>
  )
}
