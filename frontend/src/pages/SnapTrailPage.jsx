import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useLenis } from 'lenis/react'
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileDiff,
  History,
  RotateCcw,
  Upload,
  User,
  X,
} from 'lucide-react'
import { getContracts } from '../services/contracts'
import { can, getActiveDemoRole } from '../services/roles'
import { approveVersion, getVersions, restoreVersion } from '../services/versions'
import { alignClausePairs } from '../utils/diffWords'
import { formatDate } from '../utils/formatDate'
import { EASE_LUXURY, LUXURY_SPRING } from '../lib/motion'
import {
  MAROON_GLOW_HOVER,
  getButtonMotion,
  getCardFloatProps,
  getEntranceVariants,
  workspaceStagger,
} from '../lib/workspaceMotion'

function toId(id) {
  return id == null ? '' : String(id)
}

function sameId(a, b) {
  return a != null && b != null && a !== '' && b !== '' && String(a) === String(b)
}

function formatDisplayDate(iso) {
  return formatDate(iso)
}

function StatusBadge({ status, dark = false }) {
  const displayStatus = status === 'Signed' ? 'Executed' : status
  if (dark) {
    const styles = {
      Draft: 'bg-white/10 text-white/80 border-white/20',
      'In Review': 'bg-amber-500/20 text-amber-200 border-amber-400/35',
      Approved: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35',
      Executed: 'bg-sky-500/20 text-sky-200 border-sky-400/35',
      Signed: 'bg-sky-500/20 text-sky-200 border-sky-400/35',
      Superseded: 'bg-white/5 text-white/50 border-white/15',
    }
    return (
      <span
        className={`inline-flex items-center whitespace-nowrap rounded-full border px-3 py-1 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium ${
          styles[displayStatus] || styles.Draft
        }`}
      >
        {displayStatus}
      </span>
    )
  }

  const lightStyles = {
    Draft: 'bg-neutral-100 text-neutral-700 border-neutral-200',
    'In Review': 'bg-amber-50 text-amber-800 border-amber-200',
    Approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Executed: 'bg-sky-50 text-sky-800 border-sky-200',
    Signed: 'bg-sky-50 text-sky-800 border-sky-200',
    Superseded: 'bg-neutral-100 text-neutral-500 border-neutral-200',
  }
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-medium ${
        lightStyles[displayStatus] || lightStyles.Draft
      }`}
    >
      {displayStatus}
    </span>
  )
}

function ChangeBadge({ kind }) {
  if (kind === 'added') {
    return (
      <span className="rounded-full bg-[#8B001C]/15 px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8B001C]">
        Added
      </span>
    )
  }
  if (kind === 'removed') {
    return (
      <span className="rounded-full bg-neutral-200 px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-semibold uppercase tracking-[0.12em] text-neutral-700">
        Removed
      </span>
    )
  }
  if (kind === 'modified') {
    return (
      <span className="rounded-full bg-[#8B001C]/10 px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8B001C]">
        Changed
      </span>
    )
  }
  return (
    <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-semibold uppercase tracking-[0.12em] text-neutral-500">
      Unchanged
    </span>
  )
}

export default function SnapTrailPage() {
  const lenis = useLenis()
  const prefersReducedMotion = useReducedMotion()

  const [contracts, setContracts] = useState([])
  const [contractsLoading, setContractsLoading] = useState(true)
  const [contractsError, setContractsError] = useState('')
  const [activeContractId, setActiveContractId] = useState('')

  const [versions, setVersions] = useState([])
  const [versionsLoading, setVersionsLoading] = useState(false)
  const [versionsError, setVersionsError] = useState('')

  const [selectedVersionId, setSelectedVersionId] = useState('')
  const [fromVersionId, setFromVersionId] = useState('')
  const [toVersionId, setToVersionId] = useState('')
  const [onlyChanges, setOnlyChanges] = useState(false)

  const [confirmAction, setConfirmAction] = useState(null) // { type: 'restore' | 'approve', targetVersion }
  const [actionBusy, setActionBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')

  const loadContractsList = useCallback((forceRefresh = false, signal) => {
    setContractsLoading(true)
    setContractsError('')
    return getContracts({ force: Boolean(forceRefresh), signal })
      .then((list) => {
        if (signal?.aborted) return
        const safe = Array.isArray(list) ? list : []
        setContracts(safe)
        setActiveContractId((prev) => {
          if (prev && safe.some((c) => sameId(c.id, prev))) return toId(prev)
          return safe[0] ? toId(safe[0].id) : ''
        })
      })
      .catch((err) => {
        if (signal?.aborted || err?.name === 'AbortError') return
        setContracts([])
        setContractsError(err?.message || 'Could not load contracts right now. Please try again.')
      })
      .finally(() => {
        if (!signal?.aborted) {
          setContractsLoading(false)
        }
      })
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    loadContractsList(false, controller.signal)
    return () => controller.abort()
  }, [loadContractsList])

  const loadVersionsForContract = useCallback((contractId, signal) => {
    if (!contractId) {
      setVersions([])
      setSelectedVersionId('')
      setFromVersionId('')
      setToVersionId('')
      return Promise.resolve()
    }

    setVersionsLoading(true)
    setVersionsError('')
    setNotice('')
    return getVersions(contractId, { signal })
      .then((list) => {
        if (signal?.aborted) return
        const sorted = [...(Array.isArray(list) ? list : [])].sort(
          (a, b) => (a.number || 0) - (b.number || 0)
        )
        setVersions(sorted)
        const latest = sorted[sorted.length - 1]
        const previous = sorted.length > 1 ? sorted[sorted.length - 2] : sorted[0]
        setSelectedVersionId(latest ? toId(latest.id) : '')
        setToVersionId(latest ? toId(latest.id) : '')
        setFromVersionId(previous ? toId(previous.id) : '')
      })
      .catch((err) => {
        if (signal?.aborted || err?.name === 'AbortError') return
        setVersions([])
        setVersionsError(err?.message || 'Could not load version history for this contract.')
      })
      .finally(() => {
        if (!signal?.aborted) {
          setVersionsLoading(false)
        }
      })
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    loadVersionsForContract(activeContractId, controller.signal)
    return () => controller.abort()
  }, [activeContractId, loadVersionsForContract])

  useEffect(() => {
    if (!confirmAction) return
    const handleEsc = (event) => {
      if (event.key !== 'Escape') return
      if (!actionBusy) {
        setConfirmAction(null)
        setActionError('')
      }
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [confirmAction, actionBusy])

  const activeContract = useMemo(
    () => contracts.find((c) => sameId(c.id, activeContractId)) || null,
    [contracts, activeContractId]
  )

  const recentVersions = useMemo(
    () => [...versions].sort((a, b) => (b.number || 0) - (a.number || 0)),
    [versions]
  )

  const selectedVersion = useMemo(
    () => versions.find((v) => sameId(v.id, selectedVersionId)) || recentVersions[0] || null,
    [versions, selectedVersionId, recentVersions]
  )

  const fromVersion = useMemo(
    () => versions.find((v) => sameId(v.id, fromVersionId)) || null,
    [versions, fromVersionId]
  )

  const toVersion = useMemo(
    () => versions.find((v) => sameId(v.id, toVersionId)) || null,
    [versions, toVersionId]
  )

  const clausePairs = useMemo(() => {
    if (!fromVersion || !toVersion) return []
    return alignClausePairs(fromVersion.clauses, toVersion.clauses)
  }, [fromVersion, toVersion])

  const visibleClausePairs = useMemo(
    () => (onlyChanges ? clausePairs.filter((pair) => pair.hasChanges) : clausePairs),
    [clausePairs, onlyChanges]
  )

  const scrollToSection = (sectionId) => {
    const el = document.getElementById(sectionId)
    if (!el) return
    if (lenis) {
      lenis.scrollTo(el, { offset: -24 })
    } else {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  const handleSelectVersionRow = (versionItem) => {
    const key = toId(versionItem.id)
    setSelectedVersionId(key)
    setToVersionId(key)
  }

  const handleConfirmAction = async () => {
    if (!confirmAction || !activeContractId) return
    setActionBusy(true)
    setActionError('')
    try {
      if (confirmAction.type === 'restore') {
        const { version: created, versions: syncedVersions, contract: updatedContract } =
          await restoreVersion(activeContractId, confirmAction.targetVersion.id)
        setVersions(syncedVersions)
        setContracts((prev) =>
          prev.map((c) => (sameId(c.id, updatedContract.id) ? updatedContract : c))
        )
        setSelectedVersionId(toId(created.id))
        setToVersionId(toId(created.id))
        setNotice(
          `Restored ${confirmAction.targetVersion.version} as new version ${created.version}. History was preserved.`
        )
      } else if (confirmAction.type === 'approve') {
        const { version: updated, versions: syncedVersions, contract: updatedContract } =
          await approveVersion(activeContractId, confirmAction.targetVersion.id)
        setVersions(syncedVersions)
        setContracts((prev) =>
          prev.map((c) => (sameId(c.id, updatedContract.id) ? updatedContract : c))
        )
        setNotice(`Marked ${updated.version} and ${updatedContract.name} as Approved.`)
      }
      setConfirmAction(null)
    } catch (err) {
      setActionError(err?.message || 'Action could not be completed.')
    } finally {
      setActionBusy(false)
    }
  }

  const canCompare = versions.length >= 2
  const loading = contractsLoading || versionsLoading
  const errorMessage = contractsError || versionsError
  const entranceItem = getEntranceVariants(prefersReducedMotion)
  const buttonMotion = getButtonMotion(prefersReducedMotion)
  const previewFloatProps = getCardFloatProps(0, prefersReducedMotion)
  const historyFloatProps = getCardFloatProps(1, prefersReducedMotion)

  return (
    <motion.div variants={workspaceStagger} initial="hidden" animate="show" className="space-y-6 pb-10 sm:space-y-8 sm:pb-12">
      {/* Top Header — matches ClauseVault & ClauseTree */}
      <div className="flex flex-col gap-5 mb-6 border-b border-black/10 pb-6 sm:mb-8 sm:pb-8 md:flex-row md:items-end md:justify-between">
        <motion.div variants={entranceItem}>
          <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8B001C]">
            Contract Vault
          </p>
          <h1 className="mt-1 font-['Instrument_Serif',serif] text-[clamp(2.25rem,8vw,3rem)] leading-[1.06] font-normal tracking-[-0.02em] text-[#0A0A0A]">
            SnapTrail
          </h1>
          <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
            Track every change, trust every version.
          </p>
        </motion.div>

        <motion.div
          variants={entranceItem}
          className="flex flex-col gap-3 sm:flex-row sm:items-center"
        >
          <div className="relative w-full sm:w-64">
            <label htmlFor="snaptrail-contract-select" className="sr-only">
              Choose contract
            </label>
            <select
              id="snaptrail-contract-select"
              value={activeContractId}
              onChange={(event) => setActiveContractId(toId(event.target.value))}
              disabled={contracts.length === 0}
              className="w-full appearance-none rounded-full border border-neutral-200 bg-neutral-50 py-2.5 pr-9 pl-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-[#141413] outline-none transition-colors duration-200 focus:border-[#8B001C] focus:bg-white disabled:opacity-50"
            >
              {contracts.map((contract) => (
                <option key={contract.id} value={toId(contract.id)}>
                  {contract.name} ({contract.type})
                </option>
              ))}
            </select>
            <ChevronDown
              size={15}
              strokeWidth={2}
              className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-neutral-500"
            />
          </div>

          {can(getActiveDemoRole(), 'create') && (
            <motion.div {...buttonMotion}>
              <Link
                to="/features/clausevault"
                className={`inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-full bg-[#8B001C] px-5 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white shadow-[0_10px_24px_-10px_rgba(139,0,28,0.55)] transition-colors duration-200 hover:bg-[#0A0A0A] sm:w-auto ${MAROON_GLOW_HOVER}`}
              >
                <Upload size={15} strokeWidth={2.1} />
                <span>Upload</span>
              </Link>
            </motion.div>
          )}
        </motion.div>
      </div>

      <div className="mt-6">
        {/* Status Toast Notice */}
        <AnimatePresence>
          {notice && (
            <motion.div
              role="status"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.25, ease: EASE_LUXURY }}
              className="mb-6 flex items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 text-emerald-900"
            >
              <div className="flex items-center gap-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium">
                <CheckCircle2 size={17} strokeWidth={2} className="shrink-0 text-emerald-700" />
                <span>{notice}</span>
              </div>
              <button
                type="button"
                onClick={() => setNotice('')}
                aria-label="Dismiss notification"
                className="text-emerald-700 transition-opacity hover:opacity-70"
              >
                <X size={16} strokeWidth={2} />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Loading / Error / Empty Top-Level Guards */}
        {contractsLoading && contracts.length === 0 ? (
          <div className="flex min-h-[420px] items-center justify-center rounded-[32px] border border-neutral-200 bg-neutral-50 px-6 py-16 text-center font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
            Loading contract versions...
          </div>
        ) : errorMessage && contracts.length === 0 ? (
          <div className="flex min-h-[420px] flex-col items-center justify-center rounded-[32px] border border-neutral-200 bg-neutral-50 px-6 py-16 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#8B001C]/10 text-[#8B001C]">
              <AlertCircle size={20} strokeWidth={1.8} />
            </span>
            <p className="mt-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
              {errorMessage}
            </p>
            <button
              type="button"
              onClick={() => loadContractsList(true)}
              className="mt-4 rounded-full bg-[#8B001C] px-5 py-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-white hover:bg-[#0A0A0A]"
            >
              Retry
            </button>
          </div>
        ) : contracts.length === 0 ? (
          <div className="flex min-h-[420px] flex-col items-center justify-center rounded-[32px] border border-neutral-200 bg-neutral-50 px-6 py-16 text-center">
            <FileDiff size={24} strokeWidth={1.6} className="text-neutral-400" />
            <p className="mt-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
              No contracts available yet
            </p>
            <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57]">
              Add an agreement in ClauseVault to inspect versions.
            </p>
          </div>
        ) : (
          <>
            {/* TOP SECTION — Two Columns below header (stacks below xl) */}
            <section className="grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-stretch">
              {/* Left: Plain Solid Black Preview Card (~440px) */}
              <motion.div variants={entranceItem} className="xl:col-span-5">
              <motion.div
                {...previewFloatProps}
                whileHover={
                  prefersReducedMotion
                    ? undefined
                    : { y: -6, rotate: -0.5, transition: LUXURY_SPRING }
                }
                className="relative flex h-full min-h-[380px] flex-col justify-between rounded-3xl border border-white/10 bg-[#0A0A0A] p-7 text-white shadow-[0_24px_60px_-20px_rgba(0,0,0,0.48)] sm:p-8 xl:min-h-[440px]"
              >
                {/* Top Meta Row */}
                <div className="relative z-10 flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.18em] text-white/85">
                    SnapTrail
                  </span>
                  {selectedVersion ? (
                    <StatusBadge status={selectedVersion.status} dark />
                  ) : (
                    <StatusBadge status={activeContract?.status || 'Draft'} dark />
                  )}
                </div>

                {/* Main Contract Preview — flips cleanly when version changes */}
                <div className="relative z-10 my-10" style={{ perspective: 900 }}>
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={`${activeContract?.id || 'none'}-${selectedVersion?.id || 'none'}`}
                      initial={
                        prefersReducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, rotateX: 22, y: 12 }
                      }
                      animate={
                        prefersReducedMotion
                          ? { opacity: 1 }
                          : { opacity: 1, rotateX: 0, y: 0 }
                      }
                      exit={
                        prefersReducedMotion
                          ? { opacity: 0 }
                          : { opacity: 0, rotateX: -22, y: -12 }
                      }
                      transition={{ duration: 0.34, ease: EASE_LUXURY }}
                    >
                      <p className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium uppercase tracking-[0.2em] text-white/55">
                        {activeContract?.counterparty || '—'}
                      </p>
                      <h2 className="mt-3 font-['Instrument_Serif',serif] text-4xl leading-[1.06] font-normal tracking-[-0.02em] text-white sm:text-5xl">
                        {activeContract?.name || 'Select a contract'}
                      </h2>

                      <div className="mt-6 flex flex-wrap items-center gap-3">
                        <span className="inline-flex items-baseline gap-2 rounded-2xl border border-[#8B001C]/50 bg-[#8B001C]/25 px-4 py-2">
                          <span className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.16em] text-white/70">
                            Version
                          </span>
                          <span className="font-['Instrument_Serif',serif] text-3xl leading-none text-white">
                            {selectedVersion?.version || '—'}
                          </span>
                        </span>
                        {selectedVersion?.date && (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/80">
                            <Clock size={13} strokeWidth={1.9} />
                            {formatDisplayDate(selectedVersion.date)}
                          </span>
                        )}
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>

                {/* Footer Line inside Black Panel */}
                <div className="relative z-10 flex items-center justify-between gap-3 border-t border-white/15 pt-5">
                  <p className="truncate font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/70">
                    {selectedVersion?.summary || 'No version selected.'}
                  </p>
                  <span className="shrink-0 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium text-white/55">
                    {selectedVersion?.author || ''}
                  </span>
                </div>
              </motion.div>
              </motion.div>

              {/* Right: Action Buttons & Recent Versions Card */}
              <div className="flex flex-col justify-between gap-5 xl:col-span-7">
                <motion.div variants={entranceItem} className="flex flex-wrap items-center gap-3">
                  <motion.button
                    type="button"
                    disabled={!canCompare}
                    title={
                      canCompare
                        ? 'Compare two versions side by side'
                        : 'Upload at least 2 versions to compare'
                    }
                    onClick={() => scrollToSection('compare-section')}
                    {...(canCompare ? buttonMotion : {})}
                    className={`inline-flex items-center gap-2 rounded-full bg-[#8B001C] px-5 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white shadow-[0_12px_28px_-10px_rgba(139,0,28,0.55)] transition-colors duration-200 hover:bg-[#0A0A0A] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none disabled:hover:bg-[#8B001C] ${
                      canCompare ? MAROON_GLOW_HOVER : ''
                    }`}
                  >
                    <FileDiff size={15} strokeWidth={2} />
                    <span>Compare versions</span>
                  </motion.button>
                  <motion.button
                    type="button"
                    onClick={() => scrollToSection('history-section')}
                    {...buttonMotion}
                    className={`inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-5 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A] transition-colors duration-200 hover:border-[#8B001C] hover:text-[#8B001C] ${MAROON_GLOW_HOVER}`}
                  >
                    <History size={15} strokeWidth={2} />
                    <span>History</span>
                  </motion.button>
                </motion.div>

                {/* Recent Versions Card (gentle float + sliding layoutId selection highlight) */}
                <motion.div variants={entranceItem} className="flex-1">
                <motion.div
                  id="history-section"
                  {...historyFloatProps}
                  whileHover={
                    prefersReducedMotion
                      ? undefined
                      : { y: -5, rotate: 0.5, transition: LUXURY_SPRING }
                  }
                  className="h-full rounded-3xl border border-neutral-200 bg-white p-5 shadow-[0_8px_28px_-16px_rgba(0,0,0,0.08)] sm:p-6"
                >
                  <div className="flex items-center justify-between gap-2 pb-4">
                    <h2 className="font-['Instrument_Serif',serif] text-2xl font-normal text-[#0A0A0A]">
                      Recent versions
                    </h2>
                    <span className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#5C5B57] tabular-nums">
                      {recentVersions.length}{' '}
                      {recentVersions.length === 1 ? 'version' : 'versions'}
                    </span>
                  </div>

                  {versionsLoading ? (
                    <p className="py-8 text-center font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
                      Loading versions...
                    </p>
                  ) : versionsError ? (
                    <div className="flex flex-col items-center py-6 text-center">
                      <p className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#8B001C]">
                        {versionsError}
                      </p>
                      <button
                        type="button"
                        onClick={() => loadVersionsForContract(activeContractId)}
                        className="mt-3 rounded-full bg-[#8B001C] px-4 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-white"
                      >
                        Retry
                      </button>
                    </div>
                  ) : recentVersions.length === 0 ? (
                    <p className="py-8 text-center font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
                      No versions recorded yet.
                    </p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {recentVersions.map((ver) => {
                        const isSelected = sameId(selectedVersion?.id, ver.id)
                        return (
                          <button
                            key={ver.id}
                            type="button"
                            onClick={() => handleSelectVersionRow(ver)}
                            aria-pressed={isSelected}
                            className={`group relative flex w-full flex-col gap-1.5 rounded-2xl border px-4 py-3 text-left transition-colors duration-200 sm:flex-row sm:items-center sm:justify-between ${
                              isSelected
                                ? 'border-[#8B001C] text-white'
                                : 'border-neutral-200 bg-neutral-50/70 text-[#0A0A0A] hover:border-[#8B001C] hover:bg-[#8B001C]/5'
                            }`}
                          >
                            {isSelected && (
                              <motion.span
                                layoutId="snaptrail-active-version"
                                transition={LUXURY_SPRING}
                                className="pointer-events-none absolute inset-0 rounded-2xl bg-[#8B001C]"
                              />
                            )}
                            <div className="relative z-10 flex min-w-0 items-center gap-3">
                              <span
                                className={`inline-flex h-8 w-10 shrink-0 items-center justify-center rounded-lg font-['Plus_Jakarta_Sans',sans-serif] text-xs font-bold ${
                                  isSelected
                                    ? 'bg-white/20 text-white'
                                    : 'bg-white text-[#8B001C] shadow-sm'
                                }`}
                              >
                                {ver.version}
                              </span>
                              <div className="min-w-0">
                                <p
                                  className={`truncate font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium ${
                                    isSelected ? 'text-white' : 'text-[#0A0A0A]'
                                  }`}
                                >
                                  {ver.summary}
                                </p>
                                <p
                                  className={`flex items-center gap-2 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] ${
                                    isSelected ? 'text-white/80' : 'text-[#5C5B57]'
                                  }`}
                                >
                                  <span className="inline-flex items-center gap-1">
                                    <User size={11} strokeWidth={2} />
                                    {ver.author}
                                  </span>
                                  <span>·</span>
                                  <span className="tabular-nums">
                                    {formatDisplayDate(ver.date)}
                                  </span>
                                </p>
                              </div>
                            </div>

                            <span className="relative z-10 shrink-0 sm:ml-2">
                              <StatusBadge status={ver.status} dark={isSelected} />
                            </span>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </motion.div>
                </motion.div>
              </div>
            </section>

            {/* COMPARE SECTION — Comparison text stays completely STILL */}
            <section id="compare-section" className="mt-10 border-t border-black/10 pt-8">
              <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                <div>
                  <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8B001C]">
                    What changed
                  </p>
                  <h2 className="mt-1 font-['Instrument_Serif',serif] text-4xl leading-[1.08] font-normal tracking-[-0.02em] text-[#0A0A0A] sm:text-5xl">
                    Compare versions
                  </h2>
                </div>

                {versions.length >= 2 && (
                  <div className="flex flex-wrap items-center gap-3">
                    {/* From Dropdown */}
                    <div className="relative">
                      <label
                        htmlFor="compare-from"
                        className="mr-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold uppercase tracking-[0.14em] text-[#5C5B57]"
                      >
                        From
                      </label>
                      <select
                        id="compare-from"
                        value={fromVersionId}
                        onChange={(event) => setFromVersionId(toId(event.target.value))}
                        className="appearance-none rounded-xl border border-neutral-200 bg-neutral-50 py-2 pr-8 pl-3.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-[#0A0A0A] outline-none focus:border-[#8B001C] focus:bg-white"
                      >
                        {versions.map((ver) => (
                          <option key={ver.id} value={toId(ver.id)}>
                            {ver.version} · {formatDisplayDate(ver.date)}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        size={14}
                        strokeWidth={2}
                        className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-neutral-500"
                      />
                    </div>

                    {/* To Dropdown */}
                    <div className="relative">
                      <label
                        htmlFor="compare-to"
                        className="mr-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold uppercase tracking-[0.14em] text-[#5C5B57]"
                      >
                        To
                      </label>
                      <select
                        id="compare-to"
                        value={toVersionId}
                        onChange={(event) => {
                          const nextVal = toId(event.target.value)
                          setToVersionId(nextVal)
                          setSelectedVersionId(nextVal)
                        }}
                        className="appearance-none rounded-xl border border-neutral-200 bg-neutral-50 py-2 pr-8 pl-3.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-[#0A0A0A] outline-none focus:border-[#8B001C] focus:bg-white"
                      >
                        {versions.map((ver) => (
                          <option key={ver.id} value={toId(ver.id)}>
                            {ver.version} · {formatDisplayDate(ver.date)}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        size={14}
                        strokeWidth={2}
                        className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-neutral-500"
                      />
                    </div>

                    {/* Only Changes Toggle */}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={onlyChanges}
                      onClick={() => setOnlyChanges((prev) => !prev)}
                      className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold transition-colors duration-200 ${
                        onlyChanges
                          ? 'border-[#8B001C] bg-[#8B001C] text-white'
                          : 'border-neutral-200 bg-white text-[#141413] hover:border-[#8B001C]'
                      }`}
                    >
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded-full border ${
                          onlyChanges ? 'border-white bg-white text-[#8B001C]' : 'border-neutral-300'
                        }`}
                      >
                        {onlyChanges && <Check size={10} strokeWidth={3} />}
                      </span>
                      <span>Only changes</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Action Controls Bar */}
              {versions.length >= 2 && (
                <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-neutral-50/75 px-5 py-3.5">
                  <div className="flex flex-wrap items-center gap-4 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57]">
                    <span className="inline-flex items-center gap-2">
                      <span className="inline-block rounded bg-neutral-200 px-1.5 py-0.5 text-neutral-600 line-through decoration-[#8B001C] decoration-2">
                        removed
                      </span>
                      <span>Removed words</span>
                    </span>
                    <span className="inline-flex items-center gap-2">
                      <span className="inline-block rounded bg-[#8B001C]/15 px-1.5 py-0.5 font-medium text-[#8B001C]">
                        added
                      </span>
                      <span>Added words</span>
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {can(getActiveDemoRole(), 'edit') && (
                      <motion.button
                        type="button"
                        disabled={!fromVersion}
                        onClick={() => {
                          setActionError('')
                          setConfirmAction({ type: 'restore', targetVersion: fromVersion })
                        }}
                        {...buttonMotion}
                        className={`inline-flex items-center gap-2 rounded-full border border-black/15 bg-white px-4 py-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-[#0A0A0A] transition-colors hover:border-[#8B001C] hover:text-[#8B001C] disabled:cursor-not-allowed disabled:opacity-45 ${MAROON_GLOW_HOVER}`}
                      >
                        <RotateCcw size={13} strokeWidth={2} />
                        <span>Restore {fromVersion?.version || ''}</span>
                      </motion.button>
                    )}

                    {can(getActiveDemoRole(), 'approve') && (
                      <motion.button
                        type="button"
                        disabled={!selectedVersion || selectedVersion.status === 'Approved'}
                        onClick={() => {
                          setActionError('')
                          setConfirmAction({ type: 'approve', targetVersion: selectedVersion })
                        }}
                        {...buttonMotion}
                        className={`inline-flex items-center gap-2 rounded-full bg-[#8B001C] px-4 py-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-white transition-colors hover:bg-[#0A0A0A] disabled:cursor-not-allowed disabled:opacity-45 ${MAROON_GLOW_HOVER}`}
                      >
                        <CheckCircle2 size={14} strokeWidth={2} />
                        <span>
                          {selectedVersion?.status === 'Approved'
                            ? `${selectedVersion.version} Approved`
                            : `Approve ${selectedVersion?.version || ''}`}
                        </span>
                      </motion.button>
                    )}
                  </div>
                </div>
              )}

              {/* Comparison Content */}
              {loading ? (
                <div className="mt-6 rounded-3xl border border-neutral-200 bg-neutral-50 px-6 py-16 text-center font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
                  Loading comparison...
                </div>
              ) : versions.length < 2 ? (
                <div className="mt-6 flex flex-col items-center justify-center rounded-3xl border border-dashed border-neutral-300 bg-neutral-50 px-6 py-16 text-center">
                  <FileDiff size={22} strokeWidth={1.7} className="text-neutral-400" />
                  <p className="mt-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
                    Nothing to compare yet
                  </p>
                  <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57]">
                    Add another version to inspect word-by-word changes.
                  </p>
                </div>
              ) : visibleClausePairs.length === 0 ? (
                <div className="mt-6 flex flex-col items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 px-6 py-16 text-center">
                  <CheckCircle2 size={22} strokeWidth={1.7} className="text-emerald-600" />
                  <p className="mt-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
                    No differences between {fromVersion?.version} and {toVersion?.version}
                  </p>
                  <button
                    type="button"
                    onClick={() => setOnlyChanges(false)}
                    className="mt-3 rounded-full border border-neutral-300 bg-white px-4 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-[#0A0A0A] hover:border-[#8B001C] hover:text-[#8B001C]"
                  >
                    Show all clauses
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-5 sm:gap-6 xl:grid-cols-2">
                  {/* Left Side Card: FROM — slides in from left on scroll */}
                  <motion.div
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: -48 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{ duration: 0.6, ease: EASE_LUXURY }}
                    className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-[0_8px_28px_-16px_rgba(0,0,0,0.08)] sm:p-7"
                  >
                    <div className="flex items-center justify-between border-b border-neutral-200 pb-4">
                      <div>
                        <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#5C5B57]">
                          From version
                        </p>
                        <h3 className="mt-0.5 font-['Instrument_Serif',serif] text-2xl font-normal text-[#0A0A0A]">
                          {fromVersion?.version} · {fromVersion?.author}
                        </h3>
                      </div>
                      <StatusBadge status={fromVersion?.status || 'Draft'} />
                    </div>

                    <div className="mt-5 space-y-5">
                      {visibleClausePairs.map((pair, pairIdx) => {
                        let removedStep = 0
                        return (
                          <article
                            key={`from-${pair.id}`}
                            className="rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4"
                          >
                            <div className="mb-2 flex items-center justify-between gap-2">
                              <h4 className="font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
                                {pair.title}
                              </h4>
                              <ChangeBadge kind={pair.changeKind} />
                            </div>
                            <p className="font-['Plus_Jakarta_Sans',sans-serif] text-sm leading-relaxed text-[#27272A]">
                              {pair.tokens.map((tok, idx) => {
                                if (tok.type === 'added') return null
                                if (tok.type === 'removed') {
                                  const delay = 0.25 + pairIdx * 0.15 + removedStep * 0.12
                                  removedStep += 1
                                  return (
                                    <motion.span
                                      key={`${fromVersionId}-${toVersionId}-rem-${idx}`}
                                      initial={
                                        prefersReducedMotion
                                          ? { opacity: 0 }
                                          : { opacity: 0, scale: 0.94 }
                                      }
                                      whileInView={{ opacity: 1, scale: 1 }}
                                      viewport={{ once: true, amount: 0.2 }}
                                      transition={{
                                        duration: 0.35,
                                        delay: prefersReducedMotion ? 0 : Math.min(delay, 1.1),
                                        ease: EASE_LUXURY,
                                      }}
                                      className="inline-block rounded bg-neutral-200/90 px-0.5 text-neutral-500 line-through decoration-[#8B001C] decoration-2"
                                    >
                                      {tok.text}
                                    </motion.span>
                                  )
                                }
                                return <span key={idx}>{tok.text}</span>
                              })}
                            </p>
                          </article>
                        )
                      })}
                    </div>
                  </motion.div>

                  {/* Right Side Card: TO — slides in from right on scroll */}
                  <motion.div
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 48 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{ duration: 0.6, ease: EASE_LUXURY }}
                    className="rounded-3xl border border-[#8B001C]/25 bg-white p-6 shadow-[0_8px_28px_-16px_rgba(139,0,28,0.14)] sm:p-7"
                  >
                    <div className="flex items-center justify-between border-b border-neutral-200 pb-4">
                      <div>
                        <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#8B001C]">
                          To version
                        </p>
                        <h3 className="mt-0.5 font-['Instrument_Serif',serif] text-2xl font-normal text-[#0A0A0A]">
                          {toVersion?.version} · {toVersion?.author}
                        </h3>
                      </div>
                      <StatusBadge status={toVersion?.status || 'Draft'} />
                    </div>

                    <div className="mt-5 space-y-5">
                      {visibleClausePairs.map((pair, pairIdx) => {
                        let addedStep = 0
                        return (
                          <article
                            key={`to-${pair.id}`}
                            className="rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4"
                          >
                            <div className="mb-2 flex items-center justify-between gap-2">
                              <h4 className="font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
                                {pair.title}
                              </h4>
                              <ChangeBadge kind={pair.changeKind} />
                            </div>
                            <p className="font-['Plus_Jakarta_Sans',sans-serif] text-sm leading-relaxed text-[#27272A]">
                              {pair.tokens.map((tok, idx) => {
                                if (tok.type === 'removed') return null
                                if (tok.type === 'added') {
                                  const delay = 0.25 + pairIdx * 0.15 + addedStep * 0.12
                                  addedStep += 1
                                  return (
                                    <motion.mark
                                      key={`${fromVersionId}-${toVersionId}-add-${idx}`}
                                      initial={
                                        prefersReducedMotion
                                          ? { opacity: 0 }
                                          : { opacity: 0, scale: 0.94 }
                                      }
                                      whileInView={{ opacity: 1, scale: 1 }}
                                      viewport={{ once: true, amount: 0.2 }}
                                      transition={{
                                        duration: 0.35,
                                        delay: prefersReducedMotion ? 0 : Math.min(delay, 1.1),
                                        ease: EASE_LUXURY,
                                      }}
                                      className="inline-block rounded bg-[#8B001C]/15 px-1 font-medium text-[#8B001C]"
                                    >
                                      {tok.text}
                                    </motion.mark>
                                  )
                                }
                                return <span key={idx}>{tok.text}</span>
                              })}
                            </p>
                          </article>
                        )
                      })}
                    </div>
                  </motion.div>
                </div>
              )}
            </section>

            {/* BLACK BANNER */}
            <section className="mt-10">
              <div className="relative flex flex-col items-start justify-between gap-6 overflow-hidden rounded-3xl bg-[#0A0A0A] px-8 py-10 text-white sm:flex-row sm:items-center sm:px-10 sm:py-12">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#8B001C]/35 blur-[100px]"
                />
                <h2 className="relative z-10 font-['Instrument_Serif',serif] text-3xl leading-[1.08] font-normal tracking-[-0.02em] text-white sm:text-4xl">
                  Never lose a draft again.
                </h2>
                <motion.div {...buttonMotion} className="relative z-10 shrink-0">
                  <Link
                    to="/features/clausevault"
                    aria-label="Open ClauseVault"
                    className={`flex h-14 w-14 items-center justify-center rounded-full bg-[#8B001C] text-white shadow-[0_12px_28px_-8px_rgba(139,0,28,0.65)] transition-colors duration-200 hover:bg-white hover:text-[#0A0A0A] ${MAROON_GLOW_HOVER}`}
                  >
                    <ArrowRight size={22} strokeWidth={2} />
                  </Link>
                </motion.div>
              </div>
            </section>
          </>
        )}
      </div>

      {/* Confirmation Modal for Restore / Approve */}
      <AnimatePresence>
        {confirmAction && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="snaptrail-confirm-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-5 sm:p-6"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: EASE_LUXURY }}
              onClick={() => {
                if (!actionBusy) {
                  setConfirmAction(null)
                  setActionError('')
                }
              }}
              className="absolute inset-0 bg-black/65 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.24, ease: EASE_LUXURY }}
              className="relative z-10 w-full max-w-md rounded-[28px] bg-white p-6 text-[#0A0A0A] shadow-2xl sm:p-8"
            >
              <h3
                id="snaptrail-confirm-title"
                className="font-['Instrument_Serif',serif] text-3xl font-normal text-[#0A0A0A]"
              >
                {confirmAction.type === 'restore'
                  ? `Restore ${confirmAction.targetVersion?.version}?`
                  : `Approve ${confirmAction.targetVersion?.version}?`}
              </h3>
              <p className="mt-2 font-['Plus_Jakarta_Sans',sans-serif] text-sm leading-relaxed text-[#5C5B57]">
                {confirmAction.type === 'restore'
                  ? `This will create a new draft version copied from ${confirmAction.targetVersion?.version}. Existing version history will never be deleted.`
                  : `This will mark ${confirmAction.targetVersion?.version} of ${activeContract?.name} as Approved.`}
              </p>

              {actionError && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-[#8B001C]/30 bg-[#8B001C]/10 px-4 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#8B001C]"
                >
                  {actionError}
                </div>
              )}

              <div className="mt-6 flex justify-end gap-3">
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => {
                    setConfirmAction(null)
                    setActionError('')
                  }}
                  className="rounded-full border border-neutral-200 px-5 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-[#141413] hover:border-[#0A0A0A] disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={handleConfirmAction}
                  className="rounded-full bg-[#8B001C] px-6 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white transition-colors hover:bg-[#0A0A0A] disabled:opacity-50"
                >
                  {actionBusy
                    ? 'Working...'
                    : confirmAction.type === 'restore'
                      ? 'Confirm Restore'
                      : 'Confirm Approve'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
