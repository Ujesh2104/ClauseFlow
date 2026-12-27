import { useCallback, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  FilePenLine,
  FileSearch,
  History,
  MessageSquare,
  Search,
  SearchX,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react'
import { getContracts } from '../services/contracts'
import { ROLES, getDemoRole, setDemoRole } from '../services/roles'
import {
  WORKFLOW_STAGES,
  computeStageCounts,
  getAvailableTransitions,
  getNextActionBy,
  getWorkflowHistory,
  normalizeStage,
  transitionContractStatus,
} from '../services/workflow'
import { EASE_LUXURY, LUXURY_SPRING } from '../lib/motion'
import { formatDateTime } from '../utils/formatDate'
import {
  CountUpNumber,
  MAROON_GLOW_HOVER,
  getButtonMotion,
  getCardFloatProps,
  getCardTiltProps,
  getEntranceVariants,
  workspaceStagger,
} from '../lib/workspaceMotion'

const STAGE_META = [
  { id: 'Draft', subtitle: 'Initial terms & prep', icon: FilePenLine },
  { id: 'In Review', subtitle: 'Awaiting Legal sign-off', icon: FileSearch },
  { id: 'Approved', subtitle: 'Ready for execution', icon: CheckCircle2 },
  { id: 'Executed', subtitle: 'Completed & archived', icon: ShieldCheck },
]

function sameId(a, b) {
  return a != null && b != null && String(a) === String(b)
}

function formatTimestamp(iso) {
  return formatDateTime(iso)
}

function StageBadge({ status, dark = false, inverted = false }) {
  const stage = normalizeStage(status)

  if (inverted) {
    return (
      <span className="inline-flex items-center whitespace-nowrap rounded-full border border-white/30 bg-white/15 px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-medium text-white">
        {stage}
      </span>
    )
  }

  if (dark) {
    const darkStyles = {
      Draft: 'bg-white/10 text-white/80 border-white/20',
      'In Review': 'bg-amber-500/20 text-amber-200 border-amber-400/35',
      Approved: 'bg-sky-500/20 text-sky-200 border-sky-400/35',
      Executed: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35',
    }
    return (
      <span
        className={`inline-flex items-center whitespace-nowrap rounded-full border px-3 py-1 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium ${
          darkStyles[stage] || darkStyles.Draft
        }`}
      >
        {stage}
      </span>
    )
  }

  const lightStyles = {
    Draft: 'bg-neutral-100 text-neutral-700 border-neutral-200',
    'In Review': 'bg-amber-50 text-amber-800 border-amber-200',
    Approved: 'bg-sky-50 text-sky-800 border-sky-200',
    Executed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  }
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-medium ${
        lightStyles[stage] || lightStyles.Draft
      }`}
    >
      {stage}
    </span>
  )
}

export default function FlowGatePage() {
  const prefersReducedMotion = useReducedMotion()

  const [contracts, setContracts] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [role, setRole] = useState('Admin')
  const [stageFilter, setStageFilter] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedId, setSelectedId] = useState(null)

  const [history, setHistory] = useState([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [comment, setComment] = useState('')
  const [actionError, setActionError] = useState('')
  const [actionBusy, setActionBusy] = useState(false)
  const [confirmTransition, setConfirmTransition] = useState(null)
  const [notice, setNotice] = useState('')

  const loadData = useCallback((forceRefresh = false, signal) => {
    setLoading(true)
    setLoadError('')
    return Promise.all([getContracts({ force: Boolean(forceRefresh), signal }), getDemoRole()])
      .then(([contractList, storedRole]) => {
        if (signal?.aborted) return
        const safeList = Array.isArray(contractList) ? contractList : []
        setContracts(safeList)
        setRole(storedRole)
        setSelectedId((prev) => {
          if (prev != null && safeList.some((c) => sameId(c.id, prev))) return prev
          return safeList[0]?.id ?? null
        })
      })
      .catch((err) => {
        if (signal?.aborted || err?.name === 'AbortError') return
        setContracts([])
        setLoadError(err?.message || 'Could not load workflow contracts. Please try again.')
      })
      .finally(() => {
        if (!signal?.aborted) {
          setLoading(false)
        }
      })
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    loadData(false, controller.signal)
    return () => controller.abort()
  }, [loadData])

  useEffect(() => {
    if (!selectedId) {
      setHistory([])
      return
    }
    let active = true
    setHistoryLoading(true)
    setActionError('')
    getWorkflowHistory(selectedId)
      .then((entries) => {
        if (active) setHistory(Array.isArray(entries) ? entries : [])
      })
      .catch(() => {
        if (active) setHistory([])
      })
      .finally(() => {
        if (active) setHistoryLoading(false)
      })
    return () => {
      active = false
    }
  }, [selectedId])

  useEffect(() => {
    if (!confirmTransition) return
    const handleEsc = (event) => {
      if (event.key === 'Escape' && !actionBusy) {
        setConfirmTransition(null)
      }
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [confirmTransition, actionBusy])

  const stageCounts = useMemo(() => computeStageCounts(contracts), [contracts])

  const filteredContracts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return contracts.filter((contract) => {
      const stage = normalizeStage(contract.status)
      const matchesStage = stageFilter === 'All' || stage === stageFilter
      const matchesSearch =
        !q ||
        contract.name.toLowerCase().includes(q) ||
        contract.counterparty.toLowerCase().includes(q)
      return matchesStage && matchesSearch
    })
  }, [contracts, stageFilter, searchQuery])

  // Keep selectedId pointing to a visible item if possible
  useEffect(() => {
    if (filteredContracts.length === 0) return
    setSelectedId((prev) => {
      if (prev != null && filteredContracts.some((c) => sameId(c.id, prev))) return prev
      return filteredContracts[0].id
    })
  }, [filteredContracts])

  const selectedContract = useMemo(
    () => contracts.find((c) => sameId(c.id, selectedId)) || null,
    [contracts, selectedId]
  )

  const currentStage = selectedContract ? normalizeStage(selectedContract.status) : 'Draft'
  const currentStageIndex = WORKFLOW_STAGES.indexOf(currentStage)
  const progressRatio =
    WORKFLOW_STAGES.length > 1
      ? Math.max(0, currentStageIndex / (WORKFLOW_STAGES.length - 1))
      : 0

  const nextActionBy = selectedContract ? getNextActionBy(currentStage) : '—'
  const transitions = useMemo(
    () => (selectedContract ? getAvailableTransitions(currentStage, role) : []),
    [selectedContract, currentStage, role]
  )

  const handleRoleChange = async (event) => {
    const nextRole = event.target.value
    setRole(nextRole)
    setActionError('')
    await setDemoRole(nextRole)
  }

  const executeTransition = async (transition) => {
    if (!selectedContract) return
    setActionBusy(true)
    setActionError('')
    setNotice('')
    try {
      const result = await transitionContractStatus({
        contractId: selectedContract.id,
        transitionId: transition.id,
        role,
        comment,
      })
      setContracts((prev) =>
        prev.map((item) => (sameId(item.id, result.contract.id) ? result.contract : item))
      )
      setHistory(result.history)
      setComment('')
      setConfirmTransition(null)
      setNotice(`${result.contract.name} moved to ${normalizeStage(result.contract.status)}.`)
    } catch (err) {
      setActionError(err?.message || 'Could not update contract stage.')
    } finally {
      setActionBusy(false)
    }
  }

  const handleTransitionClick = (transition) => {
    setActionError('')
    if (!transition.allowed) return
    if (transition.commentRequired && !comment.trim()) {
      setActionError('Please enter a comment before sending back.')
      return
    }
    if (transition.confirm) {
      setConfirmTransition(transition)
      return
    }
    executeTransition(transition)
  }

  const entranceItem = getEntranceVariants(prefersReducedMotion)
  const buttonMotion = getButtonMotion(prefersReducedMotion)

  return (
    <motion.div variants={workspaceStagger} initial="hidden" animate="show" className="space-y-6 pb-10 sm:space-y-8 sm:pb-12">
      {/* Header — Exact ClauseTree Style */}
      <div className="flex flex-col gap-5 mb-6 border-b border-black/10 pb-6 sm:mb-8 sm:pb-8 md:flex-row md:items-end md:justify-between">
        <motion.div variants={entranceItem}>
          <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8B001C]">
            Contract Flow
          </p>
          <h1 className="mt-1 font-['Instrument_Serif',serif] text-[clamp(2.25rem,8vw,3rem)] leading-[1.06] font-normal tracking-[-0.02em] text-[#0A0A0A]">
            FlowGate
          </h1>
          <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
            Move every contract through clear approval stages.
          </p>
        </motion.div>

        <motion.div
          variants={entranceItem}
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
        >
          <div className="relative w-full sm:w-60">
            <Search
              size={15}
              strokeWidth={1.9}
              className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-neutral-400"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search contracts..."
              aria-label="Search workflow contracts"
              className="w-full rounded-full border border-neutral-200 bg-neutral-50 py-3.5 pr-5 pl-11 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#141413] placeholder-neutral-400 outline-none transition-colors duration-200 focus:border-[#8B001C] focus:bg-white"
            />
          </div>

          <span className="inline-flex items-center rounded-full border border-neutral-200 bg-neutral-50 px-4 py-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-[#141413]">
            Role: <span className="ml-1 text-[#8B001C]">{role}</span>
          </span>
        </motion.div>
      </div>

      {/* Inline Toast Notice */}
      <AnimatePresence>
        {notice && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: EASE_LUXURY }}
            className="mt-5 flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-emerald-900"
          >
            <span className="flex items-center gap-2 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium">
              <CheckCircle2 size={16} strokeWidth={2} className="shrink-0 text-emerald-700" />
              {notice}
            </span>
            <button
              type="button"
              onClick={() => setNotice('')}
              aria-label="Dismiss notification"
              className="text-emerald-700 transition-opacity hover:opacity-70"
            >
              <X size={15} strokeWidth={2} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 4 Stage Filter Cards — Staggered In + Smooth Float + Hover/Tap Lift & Fill */}
      <motion.div
        variants={entranceItem}
        className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6 xl:grid-cols-4"
      >
        {STAGE_META.map(({ id, subtitle, icon: Icon }, idx) => {
          const count = stageCounts[id] ?? 0
          const isActive = stageFilter === id
          return (
            <motion.div
              key={id}
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={
                prefersReducedMotion
                  ? { duration: 0.2 }
                  : { ...LUXURY_SPRING, delay: idx * 0.06 }
              }
            >
              <motion.div {...getCardFloatProps(idx, prefersReducedMotion)}>
                <motion.button
                  type="button"
                  onClick={() => setStageFilter((prev) => (prev === id ? 'All' : id))}
                  aria-pressed={isActive}
                  whileHover={prefersReducedMotion ? undefined : { y: -4, scale: 1.015 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
                  transition={LUXURY_SPRING}
                  className={`group w-full rounded-2xl border p-5 text-left shadow-[0_8px_28px_-14px_rgba(0,0,0,0.12)] transition-[background-color,border-color,color,box-shadow] duration-300 ease-out sm:p-6 ${
                    isActive
                      ? 'border-[#8B001C] bg-[#8B001C] text-white shadow-[0_14px_30px_-12px_rgba(139,0,28,0.5)]'
                      : 'border-neutral-200 bg-neutral-50/85 text-[#0A0A0A] hover:border-[#8B001C] hover:bg-[#8B001C] hover:text-white hover:shadow-[0_14px_30px_-12px_rgba(139,0,28,0.42)]'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors duration-300 ease-out ${
                        isActive
                          ? 'bg-white/15 text-white'
                          : 'bg-white text-[#8B001C] shadow-sm group-hover:bg-white/15 group-hover:text-white'
                      }`}
                    >
                      <Icon size={18} strokeWidth={1.9} />
                    </span>
                    <span
                      className={`font-['Instrument_Serif',serif] text-4xl leading-none font-normal tabular-nums transition-colors duration-300 ease-out ${
                        isActive ? 'text-white' : 'text-[#0A0A0A] group-hover:text-white'
                      }`}
                    >
                      {loading ? '—' : <CountUpNumber value={count} reduced={prefersReducedMotion} />}
                    </span>
                  </div>
                  <p className="mt-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold">
                    {id}
                  </p>
                  <p
                    className={`mt-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs transition-colors duration-300 ease-out ${
                      isActive ? 'text-white/80' : 'text-[#5C5B57] group-hover:text-white/80'
                    }`}
                  >
                    {subtitle}
                  </p>
                </motion.button>
              </motion.div>
            </motion.div>
          )
        })}
      </motion.div>

      {/* Main Content Area: Contract List (Left) + Black Workflow Panel (Right) */}
      {loading ? (
        <div className="mt-8 flex min-h-[360px] items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 px-6 py-16 text-center font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
          Loading approval workflows...
        </div>
      ) : loadError ? (
        <div className="mt-8 flex min-h-[360px] flex-col items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 px-6 py-16 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#8B001C]/10 text-[#8B001C]">
            <AlertCircle size={20} strokeWidth={1.8} />
          </span>
          <p className="mt-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
            {loadError}
          </p>
          <motion.button
            type="button"
            onClick={() => loadData(true)}
            {...buttonMotion}
            className={`mt-4 rounded-full bg-[#8B001C] px-5 py-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-white hover:bg-[#0A0A0A] ${MAROON_GLOW_HOVER}`}
          >
            Retry
          </motion.button>
        </div>
      ) : (
        <motion.div
          variants={entranceItem}
          className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start"
        >
          {/* Left: Contract List */}
          <section
            aria-label="Contracts queue"
            className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-[0_8px_28px_-16px_rgba(0,0,0,0.08)] sm:p-6 xl:col-span-5"
          >
            <div className="flex items-center justify-between gap-2 border-b border-neutral-200 pb-4">
              <div>
                <h2 className="font-['Instrument_Serif',serif] text-2xl font-normal text-[#0A0A0A]">
                  Contracts
                </h2>
                <p className="mt-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57]">
                  {filteredContracts.length} shown
                  {stageFilter !== 'All' ? ` in ${stageFilter}` : ''}
                </p>
              </div>
              {stageFilter !== 'All' && (
                <button
                  type="button"
                  onClick={() => setStageFilter('All')}
                  className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#141413] transition-colors hover:border-[#8B001C] hover:text-[#8B001C]"
                >
                  Show all
                </button>
              )}
            </div>

            {filteredContracts.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-400">
                  <SearchX size={19} strokeWidth={1.7} />
                </span>
                <p className="mt-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
                  {stageFilter !== 'All' && !searchQuery.trim()
                    ? `No contracts in ${stageFilter}`
                    : 'No matching contracts'}
                </p>
                <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57]">
                  Try clearing the stage filter or search query.
                </p>
              </div>
            ) : (
              <div className="mt-4 flex flex-col gap-2.5">
                {filteredContracts.map((contract) => {
                  const isSelected = sameId(selectedContract?.id, contract.id)
                  return (
                    <button
                      key={contract.id}
                      type="button"
                      onClick={() => setSelectedId(contract.id)}
                      aria-pressed={isSelected}
                      className={`group relative flex w-full flex-col gap-2 rounded-2xl border p-4 text-left transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B001C] ${
                        isSelected
                          ? 'border-[#8B001C] text-white'
                          : 'border-neutral-200 bg-neutral-50/75 text-[#0A0A0A] hover:border-[#8B001C] hover:bg-[#8B001C]/5'
                      }`}
                    >
                      {isSelected && (
                        <motion.span
                          layoutId="flowgate-active-contract"
                          transition={LUXURY_SPRING}
                          className="pointer-events-none absolute inset-0 rounded-2xl bg-[#8B001C] shadow-[0_12px_28px_-12px_rgba(139,0,28,0.55)]"
                        />
                      )}

                      <div className="relative z-10 flex items-center justify-between gap-2">
                        <span
                          className={`rounded-md px-2 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-semibold uppercase tracking-[0.12em] ${
                            isSelected
                              ? 'bg-white/20 text-white'
                              : 'bg-[#8B001C]/10 text-[#8B001C]'
                          }`}
                        >
                          {contract.type}
                        </span>
                        <StageBadge status={contract.status} inverted={isSelected} />
                      </div>

                      <div className="relative z-10">
                        <p
                          className={`font-['Instrument_Serif',serif] text-xl leading-tight font-normal ${
                            isSelected ? 'text-white' : 'text-[#0A0A0A]'
                          }`}
                        >
                          {contract.name}
                        </p>
                        <p
                          className={`mt-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs ${
                            isSelected ? 'text-white/80' : 'text-[#5C5B57]'
                          }`}
                        >
                          {contract.counterparty}
                        </p>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </section>

          {/* Right: Black Workflow Panel */}
          <aside
            aria-label="Approval workflow panel"
            className="rounded-3xl border border-white/10 bg-[#0A0A0A] p-6 text-white shadow-[0_24px_60px_-20px_rgba(0,0,0,0.5)] sm:p-8 xl:col-span-7"
          >
            <AnimatePresence mode="wait" initial={false}>
              {selectedContract ? (
                <motion.div
                  key={selectedContract.id}
                  initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.25, ease: EASE_LUXURY }}
                >
                  {/* Panel Header */}
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5">
                    <div>
                      <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.18em] text-white/50">
                        {selectedContract.counterparty} · {selectedContract.type}
                      </p>
                      <h2 className="mt-1.5 font-['Instrument_Serif',serif] text-3xl leading-[1.08] font-normal text-white sm:text-4xl">
                        {selectedContract.name}
                      </h2>
                    </div>

                    {/* Status Badge flips smoothly when stage changes */}
                    <div style={{ perspective: 700 }}>
                      <AnimatePresence mode="wait" initial={false}>
                        <motion.div
                          key={currentStage}
                          initial={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, rotateX: 80 }
                          }
                          animate={
                            prefersReducedMotion
                              ? { opacity: 1 }
                              : { opacity: 1, rotateX: 0 }
                          }
                          exit={
                            prefersReducedMotion
                              ? { opacity: 0 }
                              : { opacity: 0, rotateX: -80 }
                          }
                          transition={{ duration: 0.3, ease: EASE_LUXURY }}
                        >
                          <StageBadge status={currentStage} dark />
                        </motion.div>
                      </AnimatePresence>
                    </div>
                  </div>

                  {/* 4-Step Progress Line */}
                  <div className="mt-6">
                    <div className="relative flex items-center justify-between">
                      {/* Base Track */}
                      <div
                        aria-hidden="true"
                        className="absolute top-3.5 right-4 left-4 h-[2px] bg-white/15"
                      />
                      {/* Animated Fill Track */}
                      <motion.div
                        aria-hidden="true"
                        initial={false}
                        animate={{ scaleX: progressRatio }}
                        transition={
                          prefersReducedMotion
                            ? { duration: 0 }
                            : { duration: 0.55, ease: EASE_LUXURY }
                        }
                        className="absolute top-3.5 right-4 left-4 h-[2px] origin-left bg-[#8B001C]"
                      />

                      {WORKFLOW_STAGES.map((stage, idx) => {
                        const isCompleted = idx < currentStageIndex
                        const isCurrent = idx === currentStageIndex
                        return (
                          <div
                            key={stage}
                            className="relative z-10 flex flex-col items-center gap-2"
                          >
                            <div className="relative flex h-7 w-7 items-center justify-center">
                              {isCurrent && !prefersReducedMotion && (
                                <motion.span
                                  aria-hidden="true"
                                  animate={{ scale: [1, 1.85, 1], opacity: [0.55, 0, 0.55] }}
                                  transition={{
                                    duration: 2,
                                    repeat: Infinity,
                                    ease: 'easeInOut',
                                  }}
                                  className="absolute inset-0 rounded-full bg-[#8B001C]"
                                />
                              )}
                              <span
                                className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full border text-[11px] font-semibold transition-colors duration-300 ${
                                  isCurrent
                                    ? 'border-[#8B001C] bg-[#8B001C] text-white'
                                    : isCompleted
                                      ? 'border-[#8B001C] bg-[#8B001C] text-white'
                                      : 'border-white/25 bg-[#0A0A0A] text-white/50'
                                }`}
                              >
                                {isCompleted ? (
                                  <Check size={13} strokeWidth={2.5} />
                                ) : (
                                  <span className="tabular-nums">{idx + 1}</span>
                                )}
                              </span>
                            </div>
                            <span
                              className={`font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-medium whitespace-nowrap sm:text-xs ${
                                isCurrent
                                  ? 'text-white'
                                  : isCompleted
                                    ? 'text-white/75'
                                    : 'text-white/40'
                              }`}
                            >
                              {stage}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  {/* Next Action By */}
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3">
                    <span className="inline-flex items-center gap-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/60">
                      <UserCheck size={14} strokeWidth={1.9} className="text-[#D61F45]" />
                      Next action by
                    </span>
                    <span className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-white">
                      {nextActionBy}
                    </span>
                  </div>

                  {/* Comment Box & Current Stage Action Buttons */}
                  {transitions.length > 0 ? (
                    <div className="mt-6">
                      <label
                        htmlFor="flowgate-comment"
                        className="flex items-center gap-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.16em] text-white/55"
                      >
                        <MessageSquare size={12} strokeWidth={1.9} />
                        Comment{' '}
                        {transitions.some((t) => t.commentRequired)
                          ? '(required to send back)'
                          : '(optional)'}
                      </label>
                      <textarea
                        id="flowgate-comment"
                        rows={2}
                        value={comment}
                        onChange={(event) => {
                          setComment(event.target.value)
                          if (actionError) setActionError('')
                        }}
                        placeholder="Add review context or reason for sending back..."
                        className="mt-2 w-full resize-none rounded-2xl border border-white/15 bg-white/[0.05] px-4 py-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-white placeholder-white/35 outline-none transition-colors focus:border-[#8B001C]"
                      />

                      {actionError && (
                        <p
                          role="alert"
                          className="mt-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#FF8A9E]"
                        >
                          {actionError}
                        </p>
                      )}

                      <div className="mt-4 flex flex-wrap items-center gap-3">
                        {transitions.map((transition) => (
                          <div key={transition.id} className="flex flex-col gap-1">
                            <motion.button
                              type="button"
                              disabled={!transition.allowed || actionBusy}
                              onClick={() => handleTransitionClick(transition)}
                              {...(transition.allowed && !actionBusy ? buttonMotion : {})}
                              className={`inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-40 ${
                                transition.tone === 'primary'
                                  ? `bg-[#8B001C] text-white hover:bg-[#A30021] ${
                                      transition.allowed ? MAROON_GLOW_HOVER : ''
                                    }`
                                  : 'border border-white/20 bg-white/[0.05] text-white hover:border-[#8B001C] hover:bg-[#8B001C]/20'
                              }`}
                            >
                              <span>{transition.label}</span>
                            </motion.button>
                            {!transition.allowed && (
                              <span className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] text-white/50">
                                Needs {transition.requiredRoleText} role
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-6 flex items-center gap-2.5 rounded-2xl border border-emerald-400/25 bg-emerald-500/10 px-4 py-3 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-emerald-200">
                      <ShieldCheck size={16} strokeWidth={2} className="shrink-0" />
                      <span>This contract has completed all approval stages.</span>
                    </div>
                  )}

                  {/* Workflow History */}
                  <div className="mt-7 border-t border-white/10 pt-5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="inline-flex items-center gap-2 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.18em] text-white/50">
                        <History size={13} strokeWidth={1.9} />
                        History
                      </h3>
                      <span className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] text-white/40 tabular-nums">
                        {history.length} {history.length === 1 ? 'entry' : 'entries'}
                      </span>
                    </div>

                    {historyLoading ? (
                      <p className="mt-4 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/50">
                        Loading history...
                      </p>
                    ) : history.length === 0 ? (
                      <p className="mt-4 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/50">
                        No workflow activity recorded yet.
                      </p>
                    ) : (
                      <ol className="mt-4 space-y-3">
                        {history.map((entry) => (
                          <li
                            key={entry.id}
                            className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-white">
                                {entry.what}
                              </span>
                              <span className="inline-flex items-center gap-1 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] text-white/45 tabular-nums">
                                <Clock size={11} strokeWidth={1.9} />
                                {formatTimestamp(entry.when)}
                              </span>
                            </div>
                            <p className="mt-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] text-white/60">
                              By {entry.who}
                            </p>
                            {entry.comment && (
                              <p className="mt-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/80">
                                “{entry.comment}”
                              </p>
                            )}
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="empty-workflow"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex min-h-[280px] flex-col items-center justify-center text-center"
                >
                  <FileSearch size={22} strokeWidth={1.6} className="text-white/35" />
                  <p className="mt-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-white/60">
                    Select a contract to manage its approval stage.
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </aside>
        </motion.div>
      )}

      {/* Confirmation Modal for Approve / Mark Executed */}
      <AnimatePresence>
        {confirmTransition && selectedContract && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="flowgate-confirm-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-5 sm:p-6"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: EASE_LUXURY }}
              onClick={() => {
                if (!actionBusy) setConfirmTransition(null)
              }}
              className="absolute inset-0 bg-black/65 backdrop-blur-sm"
            />
            <motion.div
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95 }}
              animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.24, ease: EASE_LUXURY }}
              className="relative z-10 w-full max-w-md rounded-[28px] bg-white p-6 text-[#0A0A0A] shadow-2xl sm:p-8"
            >
              <h3
                id="flowgate-confirm-title"
                className="font-['Instrument_Serif',serif] text-3xl font-normal text-[#0A0A0A]"
              >
                {confirmTransition.label}?
              </h3>
              <p className="mt-2 font-['Plus_Jakarta_Sans',sans-serif] text-sm leading-relaxed text-[#5C5B57]">
                This will move <strong className="font-semibold text-[#0A0A0A]">{selectedContract.name}</strong> from{' '}
                {currentStage} to <strong className="font-semibold text-[#0A0A0A]">{confirmTransition.toStage}</strong> as{' '}
                {role}.
              </p>

              {actionError && (
                <div
                  role="alert"
                  className="mt-4 rounded-xl border border-[#8B001C]/35 bg-[#8B001C]/10 px-4 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#8B001C]"
                >
                  {actionError}
                </div>
              )}

              <div className="mt-6 flex justify-end gap-3">
                <motion.button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => setConfirmTransition(null)}
                  {...buttonMotion}
                  className="rounded-full border border-neutral-200 px-5 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-[#141413] hover:border-[#0A0A0A] disabled:opacity-50"
                >
                  Cancel
                </motion.button>
                <motion.button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => executeTransition(confirmTransition)}
                  {...buttonMotion}
                  className={`rounded-full bg-[#8B001C] px-6 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white transition-colors hover:bg-[#0A0A0A] disabled:opacity-50 ${MAROON_GLOW_HOVER}`}
                >
                  {actionBusy ? 'Updating...' : `Confirm ${confirmTransition.label}`}
                </motion.button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
