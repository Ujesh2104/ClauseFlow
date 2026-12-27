import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  ArrowRight,
  Check,
  ChevronDown,
  FileDiff,
  Layers,
  RotateCcw,
  ShieldEllipsis,
  X,
} from 'lucide-react'
import { isDemoSession } from '../services/auth'
import { getContracts } from '../services/contracts'
import { getVersions } from '../services/versions'
import { alignClausePairs } from '../utils/diffWords'
import {
  MAROON_GLOW_HOVER,
  getButtonMotion,
  getEntranceVariants,
  workspaceStagger,
} from '../lib/workspaceMotion'

function decisionsStorageKey(contractId, fromId, toId) {
  return `clauseflow_redline_decisions:${contractId}:${fromId}:${toId}`
}

function readStoredDecisions(contractId, fromId, toId) {
  if (!contractId || !fromId || !toId) return {}
  try {
    const raw = localStorage.getItem(decisionsStorageKey(contractId, fromId, toId))
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function writeStoredDecisions(contractId, fromId, toId, decisions) {
  if (!contractId || !fromId || !toId) return
  try {
    localStorage.setItem(decisionsStorageKey(contractId, fromId, toId), JSON.stringify(decisions))
  } catch {
    // Ignore storage quota errors
  }
}

export default function RedlineSyncPage() {
  const prefersReducedMotion = useReducedMotion()
  const demoMode = isDemoSession()

  const [contracts, setContracts] = useState([])
  const [activeContractId, setActiveContractId] = useState('')
  const [versions, setVersions] = useState([])
  const [fromId, setFromId] = useState('')
  const [toId, setToId] = useState('')
  const [decisions, setDecisions] = useState({})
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
          prev && safe.some((c) => String(c.id) === String(prev)) ? prev : safe[0]?.id || ''
        )
        if (safe.length === 0) setLoading(false)
      })
      .catch((err) => {
        setLoadError(err?.message || 'Could not load contracts.')
        setLoading(false)
      })
  }, [])

  useEffect(() => {
    loadContracts()
  }, [loadContracts])

  useEffect(() => {
    if (!activeContractId) return
    let active = true
    setLoading(true)
    setLoadError('')
    getVersions(activeContractId)
      .then((list) => {
        if (!active) return
        const sorted = [...list].sort((a, b) => (a.number || 0) - (b.number || 0))
        setVersions(sorted)
        const latest = sorted[sorted.length - 1]
        const prev = sorted.length > 1 ? sorted[sorted.length - 2] : sorted[0]
        const nextFrom = prev?.id || ''
        const nextTo = latest?.id || ''
        setFromId(nextFrom)
        setToId(nextTo)
        setDecisions(readStoredDecisions(activeContractId, nextFrom, nextTo))
      })
      .catch((err) => {
        if (active) setLoadError(err?.message || 'Could not load versions.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [activeContractId])

  useEffect(() => {
    if (!activeContractId || !fromId || !toId) return
    setDecisions(readStoredDecisions(activeContractId, fromId, toId))
  }, [activeContractId, fromId, toId])

  const fromVersion = useMemo(() => versions.find((v) => v.id === fromId) || null, [versions, fromId])
  const toVersion = useMemo(() => versions.find((v) => v.id === toId) || null, [versions, toId])

  const pairs = useMemo(() => {
    if (!fromVersion || !toVersion) return []
    return alignClausePairs(fromVersion.clauses, toVersion.clauses)
  }, [fromVersion, toVersion])

  const changedPairs = useMemo(() => pairs.filter((p) => p.hasChanges), [pairs])

  const handleDecision = (clauseId, choice) => {
    setDecisions((prev) => {
      const next = { ...prev, [clauseId]: choice }
      writeStoredDecisions(activeContractId, fromId, toId, next)
      return next
    })
  }

  const handleResetDecisions = () => {
    setDecisions({})
    writeStoredDecisions(activeContractId, fromId, toId, {})
  }

  const entranceItem = getEntranceVariants(prefersReducedMotion)
  const buttonMotion = getButtonMotion(prefersReducedMotion)

  return (
    <motion.div variants={workspaceStagger} initial="hidden" animate="show" className="space-y-6 pb-12 sm:space-y-8 sm:pb-12">
      {/* Header + Contract & Version Selectors */}
      <div className="flex flex-col gap-5 mb-6 border-b border-black/10 pb-6 sm:mb-8 sm:pb-8 lg:flex-row lg:items-end lg:justify-between">
        <motion.div variants={entranceItem}>
          <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#880826]">
            Contract Lens
          </p>
          <h1 className="mt-1 font-['Instrument_Serif',serif] text-[clamp(2.25rem,8vw,3rem)] leading-[1.06] font-normal tracking-[-0.02em] text-[#0A0A0A]">
            RedlineSync
          </h1>
          <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
            Review each change and see the final wording.
          </p>
        </motion.div>

        <motion.div variants={entranceItem} className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-end">
          <div className="relative w-full sm:w-64">
            <label htmlFor="redlinesync-contract" className="sr-only">
              Select contract
            </label>
            <select
              id="redlinesync-contract"
              value={activeContractId}
              onChange={(e) => setActiveContractId(e.target.value)}
              disabled={contracts.length === 0}
              className="w-full appearance-none rounded-full border border-neutral-200 bg-neutral-50 py-2.5 pr-9 pl-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-[#141413] outline-none focus:border-[#880826] focus:bg-white disabled:opacity-50"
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
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <select
                aria-label="Base version"
                value={fromId}
                disabled={versions.length < 2}
                onChange={(e) => setFromId(e.target.value)}
                className="appearance-none rounded-full border border-neutral-200 bg-neutral-50 py-2.5 pr-8 pl-3.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#141413] outline-none focus:border-[#880826] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {versions.length === 0 ? (
                  <option value="">Base version: —</option>
                ) : (
                  versions.map((v) => (
                    <option key={v.id} value={v.id}>
                      Base: {v.version}
                    </option>
                  ))
                )}
              </select>
              <ChevronDown
                size={13}
                className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-neutral-500"
              />
            </div>

            <div className="relative">
              <select
                aria-label="Compare version"
                value={toId}
                disabled={versions.length < 2}
                onChange={(e) => setToId(e.target.value)}
                className="appearance-none rounded-full border border-neutral-200 bg-neutral-50 py-2.5 pr-8 pl-3.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#141413] outline-none focus:border-[#880826] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {versions.length === 0 ? (
                  <option value="">Compare version: —</option>
                ) : (
                  versions.map((v) => (
                    <option key={v.id} value={v.id}>
                      Compare: {v.version}
                    </option>
                  ))
                )}
              </select>
              <ChevronDown
                size={13}
                className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-neutral-500"
              />
            </div>
          </div>
        </motion.div>
      </div>

      {/* Controls Bar */}
      <motion.div
        variants={entranceItem}
        className="mt-4 flex flex-wrap items-center justify-between gap-3"
      >
        <p className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium text-[#5C5B57]">
          <ShieldEllipsis size={13} strokeWidth={2} className="text-[#880826]" />
          Version review · Track and approve every agreement change
        </p>

        {versions.length >= 2 && (
          <button
            type="button"
            onClick={handleResetDecisions}
            className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3.5 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-[#141413] hover:border-[#880826] hover:text-[#880826]"
          >
            <RotateCcw size={12} strokeWidth={2} />
            Reset decisions
          </button>
        )}
      </motion.div>

      {loading ? (
        <div className="mt-8 flex min-h-[320px] items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
          Comparing versions...
        </div>
      ) : loadError ? (
        <div className="mt-8 flex min-h-[320px] flex-col items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 text-center">
          <AlertCircle size={22} className="text-[#880826]" />
          <p className="mt-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
            {loadError}
          </p>
          <motion.button
            type="button"
            onClick={loadContracts}
            {...buttonMotion}
            className={`mt-4 rounded-full bg-[#880826] px-5 py-2 text-xs font-semibold text-white ${MAROON_GLOW_HOVER}`}
          >
            Retry
          </motion.button>
        </div>
      ) : versions.length < 2 ? (
        <div className="mt-8 flex min-h-[300px] flex-col items-center justify-center rounded-3xl border border-dashed border-neutral-300 bg-neutral-50 px-6 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#880826]/10 text-[#880826]">
            <Layers size={20} strokeWidth={1.8} />
          </span>
          <p className="mt-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
            This contract currently has {versions.length} {versions.length === 1 ? 'version' : 'versions'}
          </p>
          <p className="mt-1 max-w-md font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57]">
            At least two versions are needed to compare changes. Save or edit a new version in SnapTrail first.
          </p>
          <motion.div {...buttonMotion} className="mt-5">
            <Link
              to="/features/version-snapshots"
              className={`inline-flex items-center gap-2 rounded-full bg-[#880826] px-5 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-white transition-colors hover:bg-[#0A0A0A] ${MAROON_GLOW_HOVER}`}
            >
              <span>Open SnapTrail</span>
              <ArrowRight size={14} strokeWidth={2} />
            </Link>
          </motion.div>
        </div>
      ) : changedPairs.length === 0 ? (
        <div className="mt-8 flex min-h-[280px] flex-col items-center justify-center rounded-3xl border border-dashed border-neutral-300 bg-neutral-50 px-6 text-center">
          <FileDiff size={22} className="text-neutral-400" />
          <p className="mt-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
            No differences between {fromVersion?.version} and {toVersion?.version}
          </p>
          <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57]">
            Choose two distinct versions in the Base and Compare dropdowns above.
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
                            ? 'bg-[#880826]/15 text-[#880826]'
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
                            className="rounded bg-neutral-200 px-0.5 text-neutral-500 line-through decoration-[#880826] decoration-2"
                          >
                            {tok.text}
                          </span>
                        )
                      }
                      if (tok.type === 'added') {
                        return (
                          <mark
                            key={idx}
                            className="rounded bg-[#880826]/15 px-1 font-medium text-[#880826]"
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
                          ? 'bg-[#880826] text-white'
                          : 'border border-neutral-200 bg-neutral-50 text-[#141413] hover:border-[#880826] hover:bg-[#880826] hover:text-white'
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
          <aside className="rounded-3xl border border-white/10 bg-[#0A0A0A] p-6 text-white shadow-[0_24px_60px_-20px_rgba(0,0,0,0.5)] xl:col-span-5">
            <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[#FF8A9E]">
              Preview
            </p>
            <h2 className="mt-1 font-['Instrument_Serif',serif] text-3xl font-normal text-white">
              Final agreement wording
            </h2>
            <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/55">
              Accepted changes use {toVersion?.version}. All others keep {fromVersion?.version}.
            </p>

            <div className="mt-5 space-y-4 border-t border-white/10 pt-5">
              {pairs.map((pair) => {
                const choice = decisions[pair.id] || 'pending'
                const finalText = choice === 'accepted' ? pair.toText : pair.fromText
                const sourceLabel = choice === 'accepted' ? toVersion?.version : fromVersion?.version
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
                        From {sourceLabel}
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
