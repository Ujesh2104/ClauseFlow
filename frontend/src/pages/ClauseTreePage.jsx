import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  ArrowUpRight,
  Calendar,
  ChevronDown,
  ChevronRight,
  Clock,
  ExternalLink,
  FileStack,
  GitBranch,
  Minus,
  Network,
  Plus,
  Search,
  SearchX,
  ShieldAlert,
} from 'lucide-react'
import { getContracts } from '../services/contracts'
import {
  buildContractTree,
  computeTreeSummary,
  getAncestorIds,
  getContractPath,
  getRootId,
  isExpiringSoon,
} from '../utils/buildContractTree'
import { EASE_LUXURY } from '../lib/motion'
import { formatDate } from '../utils/formatDate'
import {
  CountUpNumber,
  MAROON_GLOW_HOVER,
  getButtonMotion,
  getCardFloatProps,
  getCardTiltProps,
  getEntranceVariants,
  sampleCubicBezier,
  workspaceStagger,
} from '../lib/workspaceMotion'

function toId(id) {
  return id == null ? null : String(id)
}

function sameId(a, b) {
  return a != null && b != null && String(a) === String(b)
}

function formatDisplayDate(iso) {
  return formatDate(iso)
}

function getRiskMeta(score) {
  if (!Number.isFinite(score)) {
    return {
      label: 'N/A',
      pill: 'bg-white/10 text-white/65 border-white/15',
      bar: 'bg-white/30',
    }
  }
  if (score >= 65) {
    return {
      label: 'High',
      pill: 'bg-[#8B001C]/25 text-[#FF8A9E] border-[#8B001C]/50',
      bar: 'bg-[#D61F45]',
    }
  }
  if (score >= 35) {
    return {
      label: 'Medium',
      pill: 'bg-amber-500/15 text-amber-300 border-amber-400/35',
      bar: 'bg-amber-400',
    }
  }
  return {
    label: 'Low',
    pill: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35',
    bar: 'bg-emerald-400',
  }
}

function StatusBadge({ status, inverted = false, darkPanel = false }) {
  const displayStatus = status === 'Signed' ? 'Executed' : status
  if (inverted) {
    return (
      <span className="inline-flex items-center whitespace-nowrap rounded-full border border-white/30 bg-white/15 px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-medium text-white">
        {displayStatus}
      </span>
    )
  }

  if (darkPanel) {
    const darkStyles = {
      Draft: 'bg-white/10 text-white/75 border-white/15',
      'In Review': 'bg-amber-500/15 text-amber-200 border-amber-400/30',
      Approved: 'bg-sky-500/15 text-sky-200 border-sky-400/30',
      Executed: 'bg-emerald-500/15 text-emerald-200 border-emerald-400/30',
      Signed: 'bg-emerald-500/15 text-emerald-200 border-emerald-400/30',
    }
    return (
      <span
        className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium ${
          darkStyles[displayStatus] || darkStyles.Draft
        }`}
      >
        {displayStatus}
      </span>
    )
  }

  const lightStyles = {
    Draft: 'bg-neutral-100 text-neutral-700 border-neutral-200',
    'In Review': 'bg-amber-50 text-amber-800 border-amber-200',
    Approved: 'bg-sky-50 text-sky-800 border-sky-200',
    Executed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Signed: 'bg-emerald-50 text-emerald-800 border-emerald-200',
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

function collectVisibleEdges(node, collapsedIds, edges = []) {
  const nodeKey = toId(node?.id)
  if (!node || collapsedIds.has(nodeKey) || node.children.length === 0) return edges
  for (const child of node.children) {
    edges.push({ fromId: nodeKey, toId: toId(child.id) })
    collectVisibleEdges(child, collapsedIds, edges)
  }
  return edges
}

function DesktopTreeNode({
  node,
  selectedId,
  pathIds,
  collapsedIds,
  onSelect,
  onToggleCollapse,
  registerNodeRef,
  isRoot = false,
  depth = 0,
  reduced = false,
}) {
  const nodeKey = toId(node.id)
  const isSelected = sameId(selectedId, node.id)
  const onActivePath = pathIds.has(nodeKey)
  const hasChildren = node.children.length > 0
  const isCollapsed = collapsedIds.has(nodeKey)
  const showChildren = hasChildren && !isCollapsed
  const nodeDelay = isRoot ? 0 : 0.45 + Math.min(depth - 1, 3) * 0.14

  return (
    <motion.div
      className="flex flex-col items-center"
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.96 }}
      animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
      exit={reduced ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.96 }}
      transition={{ duration: 0.45, delay: nodeDelay, ease: EASE_LUXURY }}
    >
      {/* Node wrapper keeps card button and expand/collapse button as valid siblings */}
      <div className={`relative z-10 ${hasChildren ? 'pb-3' : ''}`}>
        <motion.button
          type="button"
          ref={(el) => registerNodeRef(nodeKey, el)}
          onClick={() => onSelect(nodeKey)}
          aria-pressed={isSelected}
          whileTap={reduced ? undefined : { scale: 0.97 }}
          className={`group flex w-[238px] flex-col rounded-2xl border p-4 text-left transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B001C] focus-visible:ring-offset-2 ${
            isSelected
              ? 'border-[#8B001C] bg-[#8B001C] text-white shadow-[0_18px_36px_-14px_rgba(139,0,28,0.58)]'
              : onActivePath
                ? 'border-[#8B001C]/55 bg-white text-[#141413] shadow-[0_10px_28px_-14px_rgba(139,0,28,0.28)] hover:-translate-y-0.5 hover:border-[#8B001C]'
                : 'border-neutral-200 bg-white text-[#141413] shadow-[0_8px_24px_-14px_rgba(0,0,0,0.14)] hover:-translate-y-0.5 hover:border-[#8B001C]'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={`rounded-md px-2 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-semibold uppercase tracking-[0.12em] ${
                isSelected
                  ? 'bg-white/15 text-white'
                  : 'bg-[#8B001C]/10 text-[#8B001C]'
              }`}
            >
              {node.type}
            </span>
            <StatusBadge status={node.status} inverted={isSelected} />
          </div>

          <h3
            className={`mt-3 font-['Instrument_Serif',serif] text-xl leading-[1.15] font-normal ${
              isSelected ? 'text-white' : 'text-[#0A0A0A]'
            }`}
          >
            {node.name}
          </h3>
          <p
            className={`mt-1 truncate font-['Plus_Jakarta_Sans',sans-serif] text-xs ${
              isSelected ? 'text-white/80' : 'text-[#5C5B57]'
            }`}
          >
            {node.counterparty}
          </p>

          {isRoot && (
            <span
              className={`mt-3 inline-flex w-fit items-center gap-1 font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-semibold uppercase tracking-[0.14em] ${
                isSelected ? 'text-white/75' : 'text-neutral-400'
              }`}
            >
              <Network size={11} strokeWidth={2} />
              Master
            </span>
          )}
        </motion.button>

        {hasChildren && (
          <motion.button
            type="button"
            onClick={() => onToggleCollapse(nodeKey)}
            whileTap={reduced ? undefined : { scale: 0.92 }}
            aria-expanded={!isCollapsed}
            aria-label={`${isCollapsed ? 'Expand' : 'Collapse'} agreements under ${node.name}`}
            className={`absolute bottom-0 left-1/2 flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full border shadow-sm transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B001C] ${
              isSelected || onActivePath
                ? 'border-[#8B001C] bg-white text-[#8B001C] hover:bg-[#8B001C] hover:text-white'
                : 'border-neutral-300 bg-white text-[#141413] hover:border-[#8B001C] hover:bg-[#8B001C] hover:text-white'
            }`}
          >
            {isCollapsed ? (
              <Plus size={12} strokeWidth={2.4} />
            ) : (
              <Minus size={12} strokeWidth={2.4} />
            )}
          </motion.button>
        )}
      </div>

      <AnimatePresence initial={false}>
        {showChildren && (
          <motion.div
            key={`${node.id}-children`}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.97 }}
            animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.97 }}
            transition={{ duration: 0.34, ease: EASE_LUXURY }}
            className="mt-12 flex items-start justify-center gap-8"
          >
            {node.children.map((child) => (
              <DesktopTreeNode
                key={child.id}
                node={child}
                selectedId={selectedId}
                pathIds={pathIds}
                collapsedIds={collapsedIds}
                onSelect={onSelect}
                onToggleCollapse={onToggleCollapse}
                registerNodeRef={registerNodeRef}
                depth={depth + 1}
                reduced={reduced}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

function MobileTreeList({
  node,
  depth = 0,
  selectedId,
  pathIds,
  collapsedIds,
  onSelect,
  onToggleCollapse,
}) {
  const nodeKey = toId(node.id)
  const isSelected = sameId(selectedId, node.id)
  const onActivePath = pathIds.has(nodeKey)
  const hasChildren = node.children.length > 0
  const isCollapsed = collapsedIds.has(nodeKey)

  return (
    <div className={depth > 0 ? 'mt-2.5 border-l-2 border-neutral-200 pl-4' : ''}>
      <div className="flex items-start gap-2">
        {hasChildren ? (
          <button
            type="button"
            onClick={() => onToggleCollapse(nodeKey)}
            aria-expanded={!isCollapsed}
            aria-label={`${isCollapsed ? 'Expand' : 'Collapse'} agreements under ${node.name}`}
            className="mt-3 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-neutral-200 bg-white text-[#141413] transition-colors hover:border-[#8B001C] hover:bg-[#8B001C] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B001C]"
          >
            {isCollapsed ? (
              <ChevronRight size={14} strokeWidth={2.2} />
            ) : (
              <ChevronDown size={14} strokeWidth={2.2} />
            )}
          </button>
        ) : (
          <span className="mt-5 h-px w-3 shrink-0 bg-neutral-300" aria-hidden="true" />
        )}

        <button
          type="button"
          onClick={() => onSelect(nodeKey)}
          aria-pressed={isSelected}
          className={`flex min-w-0 flex-1 flex-col rounded-2xl border p-4 text-left transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B001C] sm:p-5 ${
            isSelected
              ? 'border-[#8B001C] bg-[#8B001C] text-white shadow-[0_12px_28px_-14px_rgba(139,0,28,0.55)]'
              : onActivePath
                ? 'border-[#8B001C]/50 bg-white text-[#141413] hover:border-[#8B001C]'
                : 'border-neutral-200 bg-white text-[#141413] hover:border-[#8B001C]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`rounded-md px-2 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-semibold uppercase tracking-[0.12em] ${
                isSelected ? 'bg-white/15 text-white' : 'bg-[#8B001C]/10 text-[#8B001C]'
              }`}
            >
              {node.type}
            </span>
            <StatusBadge status={node.status} inverted={isSelected} />
          </div>
          <h3
            className={`mt-2 font-['Instrument_Serif',serif] text-xl leading-tight font-normal ${
              isSelected ? 'text-white' : 'text-[#0A0A0A]'
            }`}
          >
            {node.name}
          </h3>
          <p
            className={`mt-0.5 truncate font-['Plus_Jakarta_Sans',sans-serif] text-xs ${
              isSelected ? 'text-white/80' : 'text-[#5C5B57]'
            }`}
          >
            {node.counterparty}
          </p>
        </button>
      </div>

      {hasChildren && !isCollapsed && (
        <div className="ml-3.5 mt-1">
          {node.children.map((child) => (
            <MobileTreeList
              key={child.id}
              node={child}
              depth={depth + 1}
              selectedId={selectedId}
              pathIds={pathIds}
              collapsedIds={collapsedIds}
              onSelect={onSelect}
              onToggleCollapse={onToggleCollapse}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default function ClauseTreePage() {
  const navigate = useNavigate()
  const prefersReducedMotion = useReducedMotion()
  const searchWrapRef = useRef(null)
  const stageRef = useRef(null)
  const nodeRefs = useRef(new Map())

  const [contracts, setContracts] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [activeRootId, setActiveRootId] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [collapsedIds, setCollapsedIds] = useState(() => new Set())
  const [searchQuery, setSearchQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [connectors, setConnectors] = useState([])
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 })

  const abortRef = useRef(null)

  const loadContracts = useCallback((forceRefresh = false) => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setLoading(true)
    setLoadError('')
    return getContracts({ force: Boolean(forceRefresh), signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return
        const list = Array.isArray(data) ? data : []
        setContracts(list)
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.name === 'AbortError') return
        setContracts([])
        setLoadError(err?.message || 'Could not load contract hierarchy. Please try again.')
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })
  }, [])

  useEffect(() => {
    loadContracts(false)
    return () => {
      abortRef.current?.abort()
    }
  }, [loadContracts])

  const { roots, byId, parentById } = useMemo(() => buildContractTree(contracts), [contracts])

  const summary = useMemo(() => computeTreeSummary(contracts, parentById), [contracts, parentById])

  // Pick default master: first master with children, otherwise first root
  useEffect(() => {
    if (roots.length === 0) {
      setActiveRootId(null)
      setSelectedId(null)
      return
    }
    setActiveRootId((prev) => {
      if (prev && roots.some((root) => sameId(root.id, prev))) return toId(prev)
      const withChildren = roots.find((root) => root.children.length > 0)
      return toId((withChildren || roots[0]).id)
    })
  }, [roots])

  // Keep a valid selected node whenever active root changes
  useEffect(() => {
    const rootKey = toId(activeRootId)
    if (!rootKey || !byId.has(rootKey)) return
    setSelectedId((prev) => {
      if (prev && sameId(getRootId(prev, parentById, byId), rootKey)) return toId(prev)
      return rootKey
    })
  }, [activeRootId, byId, parentById])

  const activeRoot = useMemo(
    () => roots.find((root) => sameId(root.id, activeRootId)) || null,
    [roots, activeRootId]
  )

  const selectedContract = useMemo(
    () => (selectedId ? byId.get(toId(selectedId)) || null : null),
    [selectedId, byId]
  )

  const selectedParent = useMemo(() => {
    if (!selectedContract) return null
    const pid = parentById.get(toId(selectedContract.id))
    return pid != null ? byId.get(toId(pid)) || null : null
  }, [selectedContract, parentById, byId])

  const activePath = useMemo(
    () => getContractPath(selectedId, parentById, byId),
    [selectedId, parentById, byId]
  )

  const pathIds = useMemo(() => new Set(activePath.map((node) => toId(node.id))), [activePath])

  const pathEdgeKeys = useMemo(() => {
    const keys = new Set()
    for (let i = 0; i < activePath.length - 1; i += 1) {
      keys.add(`${toId(activePath[i].id)}->${toId(activePath[i + 1].id)}`)
    }
    return keys
  }, [activePath])

  // Search results across all contracts (matches name or counterparty)
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return []
    return contracts.filter(
      (contract) =>
        contract.name.toLowerCase().includes(q) ||
        contract.counterparty.toLowerCase().includes(q)
    )
  }, [contracts, searchQuery])

  // Close search dropdown on outside click or Escape
  useEffect(() => {
    if (!searchOpen) return
    const handleClickOutside = (event) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(event.target)) {
        setSearchOpen(false)
      }
    }
    const handleEsc = (event) => {
      if (event.key === 'Escape') setSearchOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    window.addEventListener('keydown', handleEsc)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      window.removeEventListener('keydown', handleEsc)
    }
  }, [searchOpen])

  const registerNodeRef = useCallback((id, el) => {
    const key = toId(id)
    if (!key) return
    if (el) nodeRefs.current.set(key, el)
    else nodeRefs.current.delete(key)
  }, [])

  const measureConnectors = useCallback(() => {
    const stageEl = stageRef.current
    if (!stageEl || !activeRoot) {
      setConnectors([])
      return
    }

    const stageRect = stageEl.getBoundingClientRect()
    const visibleEdges = collectVisibleEdges(activeRoot, collapsedIds)
    const nextConnectors = []

    for (const { fromId, toId } of visibleEdges) {
      const parentEl = nodeRefs.current.get(fromId)
      const childEl = nodeRefs.current.get(toId)
      if (!parentEl || !childEl) continue

      const pRect = parentEl.getBoundingClientRect()
      const cRect = childEl.getBoundingClientRect()

      // Skip zero-sized hidden rects (e.g., mobile layout where desktop tree is display:none)
      if (pRect.width === 0 || cRect.width === 0) continue

      const x1 = pRect.left - stageRect.left + pRect.width / 2
      const y1 = pRect.bottom - stageRect.top
      const x2 = cRect.left - stageRect.left + cRect.width / 2
      const y2 = cRect.top - stageRect.top
      const midY = (y1 + y2) / 2
      const key = `${fromId}->${toId}`
      const sampled = sampleCubicBezier(
        { x: x1, y: y1 },
        { x: x1, y: midY },
        { x: x2, y: midY },
        { x: x2, y: y2 },
        20
      )

      nextConnectors.push({
        key,
        d: `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`,
        active: pathEdgeKeys.has(key),
        sampled,
      })
    }

    setStageSize({ width: stageEl.scrollWidth, height: stageEl.scrollHeight })
    setConnectors(nextConnectors)
  }, [activeRoot, collapsedIds, pathEdgeKeys])

  // Re-measure connectors after DOM commits, on resize, and on branch/selection changes
  useLayoutEffect(() => {
    measureConnectors()
    const raf = requestAnimationFrame(measureConnectors)
    return () => cancelAnimationFrame(raf)
  }, [measureConnectors])

  useEffect(() => {
    const stageEl = stageRef.current
    if (!stageEl) return undefined

    const handleResize = () => measureConnectors()
    window.addEventListener('resize', handleResize)

    let resizeObserver
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(handleResize)
      resizeObserver.observe(stageEl)
    }

    return () => {
      window.removeEventListener('resize', handleResize)
      resizeObserver?.disconnect()
    }
  }, [measureConnectors])

  const handleToggleCollapse = useCallback((nodeId) => {
    const key = toId(nodeId)
    setCollapsedIds((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }, [])

  const handleSelectSearchResult = (contractId) => {
    const key = toId(contractId)
    const rootId = getRootId(key, parentById, byId)
    const ancestors = getAncestorIds(key, parentById, byId)
    if (rootId != null) setActiveRootId(rootId)
    if (ancestors.length > 0) {
      setCollapsedIds((prev) => {
        const next = new Set(prev)
        for (const ancestorId of ancestors) next.delete(toId(ancestorId))
        return next
      })
    }
    setSelectedId(key)
    setSearchOpen(false)
    setSearchQuery('')
  }

  const handleSelectPathNode = (nodeId) => {
    const key = toId(nodeId)
    const ancestors = getAncestorIds(key, parentById, byId)
    if (ancestors.length > 0) {
      setCollapsedIds((prev) => {
        const next = new Set(prev)
        for (const ancestorId of ancestors) next.delete(toId(ancestorId))
        return next
      })
    }
    setSelectedId(key)
  }

  const handleOpenContract = () => {
    if (!selectedContract) return
    navigate(`/features/clausevault?open=${encodeURIComponent(selectedContract.id)}`)
  }

  const summaryCards = [
    {
      label: 'Main agreements',
      caption: 'No parent contract',
      value: summary.masterCount,
      icon: Network,
    },
    {
      label: 'Linked agreements',
      caption: 'Connected to a main agreement',
      value: summary.childCount,
      icon: GitBranch,
    },
    {
      label: 'Expiring soon',
      caption: 'Within the next 30 days',
      value: summary.expiringSoonCount,
      icon: Clock,
    },
  ]

  const inactiveConnectors = connectors.filter((c) => !c.active)
  const activeConnectors = connectors.filter((c) => c.active)
  const riskMeta = getRiskMeta(selectedContract?.riskScore)
  const expiringSoonSelected = isExpiringSoon(selectedContract?.expiryDate, 30)
  const entranceItem = getEntranceVariants(prefersReducedMotion)
  const buttonMotion = getButtonMotion(prefersReducedMotion)

  return (
    <motion.div
      variants={workspaceStagger}
      initial="hidden"
      animate="show"
      className="space-y-6 pb-10 sm:space-y-8 sm:pb-12"
    >
      {/* Top Header: Title, Subtitle, Search Box */}
      <div className="mb-6 flex flex-col gap-5 border-b border-black/10 pb-6 sm:mb-8 sm:pb-8 md:flex-row md:items-end md:justify-between">
        <motion.div variants={entranceItem}>
          <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8B001C]">
            Contract Vault
          </p>
          <h1 className="mt-1.5 font-['Instrument_Serif',serif] text-[clamp(2.25rem,8vw,3rem)] leading-[1.06] font-normal tracking-[-0.02em] text-[#0A0A0A]">
            ClauseTree
          </h1>
          <p className="mt-2 font-['Plus_Jakarta_Sans',sans-serif] text-sm leading-relaxed text-[#5C5B57]">
            See how every agreement connects to its parent contract.
          </p>
        </motion.div>

        {/* Search Dropdown */}
        <motion.div variants={entranceItem} ref={searchWrapRef} className="relative w-full md:w-80">
          <Search
            size={16}
            strokeWidth={1.9}
            className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-neutral-400"
          />
          <input
            type="search"
            value={searchQuery}
            onFocus={() => setSearchOpen(true)}
            onChange={(event) => {
              setSearchQuery(event.target.value)
              setSearchOpen(true)
            }}
            placeholder="Search agreements or parties..."
            aria-label="Search contract hierarchy"
            className="w-full rounded-full border border-neutral-200 bg-neutral-50 py-3.5 pr-5 pl-11 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#141413] placeholder-neutral-400 outline-none transition-colors duration-200 focus:border-[#8B001C] focus:bg-white"
          />

          {searchOpen && searchQuery.trim().length > 0 && (
            <div
              role="listbox"
              aria-label="Matching contracts"
              className="absolute top-full right-0 left-0 z-30 mt-2 max-h-72 overflow-y-auto rounded-2xl border border-neutral-200 bg-white p-1.5 shadow-[0_20px_50px_-14px_rgba(0,0,0,0.25)]"
            >
              {searchResults.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-4 py-6 text-center">
                  <SearchX size={18} strokeWidth={1.7} className="text-neutral-400" />
                  <p className="mt-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#5C5B57]">
                    No contracts found
                  </p>
                </div>
              ) : (
                searchResults.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={selectedId === item.id}
                    onClick={() => handleSelectSearchResult(item.id)}
                    className="group flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition-colors duration-150 hover:bg-[#8B001C] hover:text-white focus:bg-[#8B001C] focus:text-white focus:outline-none"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-[#0A0A0A] group-hover:text-white group-focus:text-white">
                        {item.name}
                      </p>
                      <p className="truncate font-['Plus_Jakarta_Sans',sans-serif] text-[11px] text-[#5C5B57] group-hover:text-white/80 group-focus:text-white/80">
                        {item.counterparty} · {item.type}
                      </p>
                    </div>
                    <ArrowUpRight
                      size={14}
                      strokeWidth={2}
                      className="shrink-0 text-neutral-400 group-hover:text-white group-focus:text-white"
                    />
                  </button>
                ))
              )}
            </div>
          )}
        </motion.div>
      </div>

      {/* 3 Summary Cards — Gentle Staggered Float (y: 0 -> -10, 4s) + Count Up + Hover Tilt */}
      <motion.div variants={entranceItem} className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
        {summaryCards.map(({ label, caption, value, icon: Icon }, idx) => (
          <motion.div key={label} {...getCardFloatProps(idx, prefersReducedMotion)}>
            <motion.div
              {...getCardTiltProps(idx, prefersReducedMotion)}
              className="rounded-2xl border border-neutral-200 bg-neutral-50/85 p-5 shadow-[0_8px_28px_-14px_rgba(0,0,0,0.1)] sm:p-6"
            >
              <div className="flex items-start justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#8B001C] shadow-sm">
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
                {caption}
              </p>
            </motion.div>
          </motion.div>
        ))}
      </motion.div>

      {/* Main Content Area: Tree Canvas (Left) + Black Details Panel (Right ~360px) */}
      {loading ? (
        <div className="mt-8 flex min-h-[360px] items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 px-6 py-16 text-center font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
          Loading contract hierarchy...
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
            onClick={() => loadContracts(true)}
            {...buttonMotion}
            className={`mt-4 rounded-full bg-[#8B001C] px-5 py-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-white transition-colors hover:bg-[#0A0A0A] ${MAROON_GLOW_HOVER}`}
          >
            Retry
          </motion.button>
        </div>
      ) : roots.length === 0 ? (
        <div className="mt-8 flex min-h-[360px] flex-col items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 px-6 py-16 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-neutral-400 shadow-sm">
            <FileStack size={20} strokeWidth={1.7} />
          </span>
          <p className="mt-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
            No contracts found
          </p>
          <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57]">
            Upload agreements in ClauseVault to build your hierarchy tree.
          </p>
        </div>
      ) : (
        <motion.div
          variants={entranceItem}
          className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-8"
        >
          {/* Left: Dotted Tree Canvas */}
          <section
            aria-label="Contract hierarchy tree"
            className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-[0_8px_28px_-16px_rgba(0,0,0,0.08)]"
          >
            {/* Master Selector Toolbar */}
            <div className="flex flex-col gap-4 border-b border-neutral-200 bg-white px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#8B001C]/10 text-[#8B001C]">
                  <Network size={16} strokeWidth={2} />
                </span>
                <div>
                  <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#5C5B57]">
                    Master Agreement
                  </p>
                  <p className="font-['Plus_Jakarta_Sans',sans-serif] text-xs text-neutral-500">
                    {activeRoot?.children.length || 0} linked{' '}
                    {(activeRoot?.children.length || 0) === 1 ? 'agreement' : 'agreements'}
                  </p>
                </div>
              </div>

              <div className="relative w-full sm:w-72">
                <label htmlFor="master-select" className="sr-only">
                  Select master agreement
                </label>
                <select
                  id="master-select"
                  value={activeRootId != null ? String(activeRootId) : ''}
                  onChange={(event) => {
                    const nextRoot = toId(event.target.value)
                    setActiveRootId(nextRoot)
                    setSelectedId(nextRoot)
                  }}
                  style={{
                    WebkitAppearance: 'none',
                    MozAppearance: 'none',
                    appearance: 'none',
                    backgroundImage: 'none',
                  }}
                  className="w-full appearance-none rounded-xl border border-neutral-200 bg-neutral-50 py-3 pr-10 pl-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-[#0A0A0A] outline-none transition-colors focus:border-[#8B001C] focus:bg-white"
                >
                  {roots.map((root) => (
                    <option key={root.id} value={String(root.id)}>
                      {root.name} ({root.type})
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={15}
                  strokeWidth={2}
                  className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-neutral-500"
                />
              </div>
            </div>

            {/* Dotted Canvas Area */}
            <div
              className="relative min-h-[380px] flex-1 overflow-x-auto px-5 py-7 pb-10 sm:p-8 sm:pb-10"
              style={{
                backgroundColor: '#FAF9F8',
                backgroundImage:
                  'radial-gradient(rgba(20, 20, 19, 0.14) 1px, transparent 1px)',
                backgroundSize: '20px 20px',
              }}
            >
              {/* Desktop Tree (SVG Curved Connectors — tree never floats) */}
              <div
                ref={stageRef}
                className="relative hidden min-w-max flex-col items-center py-6 lg:flex"
              >
                {stageSize.width > 0 && connectors.length > 0 && (
                  <svg
                    aria-hidden="true"
                    width={stageSize.width}
                    height={stageSize.height}
                    viewBox={`0 0 ${stageSize.width} ${stageSize.height}`}
                    className="pointer-events-none absolute inset-0 z-0 overflow-visible"
                  >
                    {inactiveConnectors.map((conn) => (
                      <motion.path
                        key={`${activeRootId}-${conn.key}-idle`}
                        d={conn.d}
                        fill="none"
                        stroke="rgba(20, 20, 19, 0.24)"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        initial={prefersReducedMotion ? false : { pathLength: 0, opacity: 0.4 }}
                        animate={{ pathLength: 1, opacity: 1 }}
                        transition={
                          prefersReducedMotion
                            ? { duration: 0 }
                            : { duration: 0.5, delay: 0.25, ease: EASE_LUXURY }
                        }
                      />
                    ))}
                    {activeConnectors.map((conn, idx) => (
                      <g key={`${activeRootId}-${conn.key}-active`}>
                        <motion.path
                          d={conn.d}
                          fill="none"
                          stroke="#8B001C"
                          strokeWidth="2.6"
                          strokeLinecap="round"
                          initial={prefersReducedMotion ? false : { pathLength: 0 }}
                          animate={{ pathLength: 1 }}
                          transition={
                            prefersReducedMotion
                              ? { duration: 0 }
                              : { duration: 0.55, delay: 0.25, ease: EASE_LUXURY }
                          }
                        />
                        {!prefersReducedMotion && conn.sampled && (
                          <motion.g
                            initial={{ x: conn.sampled.xs[0], y: conn.sampled.ys[0], opacity: 0 }}
                            animate={{
                              x: conn.sampled.xs,
                              y: conn.sampled.ys,
                              opacity: [0, 1, 1, 0],
                            }}
                            transition={{
                              duration: 2.2,
                              delay: 0.75 + idx * 0.25,
                              repeat: Infinity,
                              repeatDelay: 0.4,
                              ease: 'easeInOut',
                            }}
                          >
                            <circle r="4.5" fill="#8B001C" />
                          </motion.g>
                        )}
                      </g>
                    ))}
                  </svg>
                )}

                {activeRoot && (
                  <DesktopTreeNode
                    node={activeRoot}
                    selectedId={selectedId}
                    pathIds={pathIds}
                    collapsedIds={collapsedIds}
                    onSelect={setSelectedId}
                    onToggleCollapse={handleToggleCollapse}
                    registerNodeRef={registerNodeRef}
                    isRoot
                    depth={0}
                    reduced={prefersReducedMotion}
                  />
                )}

                {activeRoot && activeRoot.children.length === 0 && (
                  <div className="relative z-10 mt-6 rounded-full border border-dashed border-neutral-300 bg-white/90 px-4 py-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#5C5B57] shadow-sm">
                    No linked agreements yet
                  </div>
                )}
              </div>

              {/* Mobile / Tablet Indented List (Below lg) */}
              <div className="lg:hidden">
                {activeRoot && (
                  <MobileTreeList
                    node={activeRoot}
                    selectedId={selectedId}
                    pathIds={pathIds}
                    collapsedIds={collapsedIds}
                    onSelect={setSelectedId}
                    onToggleCollapse={handleToggleCollapse}
                  />
                )}

                {activeRoot && activeRoot.children.length === 0 && (
                  <div className="mt-5 rounded-xl border border-dashed border-neutral-300 bg-white/90 px-4 py-3 text-center font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#5C5B57]">
                    No linked agreements yet
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Right: Black Details Panel (~360px) — crossfades when selection changes */}
          <aside
            aria-label="Selected contract details"
            className="w-full rounded-3xl bg-[#0A0A0A] p-6 pb-8 text-white shadow-[0_24px_60px_-20px_rgba(0,0,0,0.5)] sm:p-7 sm:pb-9 lg:sticky lg:top-6 lg:w-[360px] lg:shrink-0"
          >
            <AnimatePresence mode="wait" initial={false}>
            {selectedContract ? (
              <motion.div
                key={selectedContract.id}
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                transition={{ duration: 0.25, ease: EASE_LUXURY }}
                className="flex flex-col"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-[#8B001C]/25 px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#FF8A9E]">
                    {selectedContract.type}
                  </span>
                  <StatusBadge status={selectedContract.status} darkPanel />
                </div>

                <h2 className="mt-4 font-['Instrument_Serif',serif] text-3xl leading-[1.1] font-normal text-white">
                  {selectedContract.name}
                </h2>
                <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-white/65">
                  {selectedContract.counterparty}
                </p>

                {/* Metadata Grid */}
                <div className="mt-6 space-y-3 border-t border-white/10 pt-5">
                  <div className="flex items-start justify-between gap-3">
                    <span className="font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/50">
                      Parent
                    </span>
                    <span className="text-right font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-white">
                      {selectedParent ? selectedParent.name : 'None (Master)'}
                    </span>
                  </div>

                  <div className="flex items-start justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/50">
                      <Calendar size={12} strokeWidth={1.9} />
                      Effective date
                    </span>
                    <span className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-white tabular-nums">
                      {formatDisplayDate(selectedContract.effectiveDate)}
                    </span>
                  </div>

                  <div className="flex items-start justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/50">
                      <Clock size={12} strokeWidth={1.9} />
                      Expiry date
                    </span>
                    <span
                      className={`font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium tabular-nums ${
                        expiringSoonSelected ? 'text-amber-300' : 'text-white'
                      }`}
                    >
                      {formatDisplayDate(selectedContract.expiryDate)}
                      {expiringSoonSelected ? ' · Soon' : ''}
                    </span>
                  </div>

                  <div className="pt-1">
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/50">
                        <ShieldAlert size={12} strokeWidth={1.9} />
                        Risk score (higher = riskier)
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold tabular-nums ${riskMeta.pill}`}
                      >
                        {Number.isFinite(selectedContract.riskScore)
                          ? `${selectedContract.riskScore} · ${riskMeta.label}`
                          : 'N/A'}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${riskMeta.bar}`}
                        style={{
                          width: `${Math.max(
                            0,
                            Math.min(100, selectedContract.riskScore || 0)
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* Clickable Path List */}
                <div className="mt-6 border-t border-white/10 pt-5">
                  <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.18em] text-white/45">
                    Path
                  </p>
                  <ol className="mt-3 flex flex-col gap-1.5">
                    {activePath.map((node, index) => {
                      const isCurrent = sameId(node.id, selectedContract.id)
                      return (
                        <li key={node.id} className="flex items-center gap-2">
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-semibold tabular-nums ${
                              isCurrent
                                ? 'bg-[#8B001C] text-white'
                                : 'bg-white/10 text-white/60'
                            }`}
                          >
                            {index + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleSelectPathNode(node.id)}
                            className={`min-w-0 flex-1 truncate rounded-lg px-2.5 py-1.5 text-left font-['Plus_Jakarta_Sans',sans-serif] text-xs transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B001C] ${
                              isCurrent
                                ? 'bg-[#8B001C]/20 font-semibold text-white'
                                : 'text-white/70 hover:bg-white/10 hover:text-white'
                            }`}
                          >
                            {node.name}
                          </button>
                        </li>
                      )
                    })}
                  </ol>
                </div>

                {/* Action Button */}
                <motion.button
                  type="button"
                  onClick={handleOpenContract}
                  {...buttonMotion}
                  className={`mt-7 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#8B001C] px-5 py-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white shadow-[0_12px_28px_-10px_rgba(139,0,28,0.65)] transition-colors duration-200 hover:bg-[#A30021] focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0A0A] ${MAROON_GLOW_HOVER}`}
                >
                  <span>Open contract</span>
                  <ExternalLink size={15} strokeWidth={2} />
                </motion.button>
              </motion.div>
            ) : (
              <motion.div
                key="empty-selection"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="flex min-h-[240px] flex-col items-center justify-center text-center"
              >
                <Network size={22} strokeWidth={1.6} className="text-white/35" />
                <p className="mt-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-white/60">
                  Select a contract node to inspect its details.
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
