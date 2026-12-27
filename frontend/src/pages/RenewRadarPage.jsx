import { useCallback, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  Bell,
  BellRing,
  Calendar,
  CalendarCheck2,
  ChevronDown,
  Clock,
  RefreshCw,
  Search,
  SearchX,
  X,
} from 'lucide-react'
import { isDemoSession } from '../services/auth'
import { getContracts, updateContractExpiry } from '../services/contracts'
import { getReminderContractIds, setContractReminder } from '../services/renewals'
import { ROLES, can, getDemoRole, getRolesWithAction, setDemoRole } from '../services/roles'
import {
  computeRenewalCounts,
  enrichRenewals,
  getNext12Months,
  isStrictlyLaterDate,
} from '../utils/renewals'
import { EASE_LUXURY, LUXURY_SPRING } from '../lib/motion'
import { formatDate } from '../utils/formatDate'
import {
  CountUpNumber,
  MAROON_GLOW_HOVER,
  getButtonMotion,
  getCardFloatProps,
  getCardTiltProps,
  getEntranceVariants,
  workspaceStagger,
} from '../lib/workspaceMotion'

const BUCKET_CARDS = [
  { id: '0-30', label: 'Due in 0-30 days', subtitle: 'Immediate action window', icon: AlertCircle },
  { id: '31-60', label: '31-60 days', subtitle: 'Upcoming review cycle', icon: Clock },
  { id: '61-90', label: '61-90 days', subtitle: 'Early planning horizon', icon: Calendar },
]

function formatDisplayDate(iso) {
  return formatDate(iso)
}

function addOneDayIso(iso) {
  const base = iso ? new Date(`${iso}T00:00:00`) : new Date()
  if (Number.isNaN(base.getTime())) return new Date().toISOString().slice(0, 10)
  base.setDate(base.getDate() + 1)
  return `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-${String(base.getDate()).padStart(2, '0')}`
}

function addOneYearIso(iso) {
  const today = new Date()
  const parsed = iso ? new Date(`${iso}T00:00:00`) : today
  const base = Number.isNaN(parsed.getTime()) || parsed < today ? today : parsed
  const next = new Date(base.getFullYear() + 1, base.getMonth(), base.getDate())
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`
}

function getShortLabel(name = '') {
  const words = name.trim().split(/\s+/)
  if (words.length <= 2) return name
  return `${words[0]} ${words[1]}`
}

function RenewalBadge({ bucket, label, inverted = false }) {
  if (inverted) {
    return (
      <span className="inline-flex items-center whitespace-nowrap rounded-full border border-white/30 bg-white/15 px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-medium text-white">
        {label}
      </span>
    )
  }

  const styles = {
    Overdue: 'border-[#8B001C]/40 bg-[#8B001C]/15 text-[#8B001C]',
    '0-30': 'border-amber-200 bg-amber-50 text-amber-800',
    '31-60': 'border-sky-200 bg-sky-50 text-sky-800',
    '61-90': 'border-emerald-200 bg-emerald-50 text-emerald-800',
    Later: 'border-neutral-200 bg-neutral-100 text-neutral-600',
  }

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-medium ${
        styles[bucket] || styles.Later
      }`}
    >
      {label}
    </span>
  )
}

export default function RenewRadarPage() {
  const prefersReducedMotion = useReducedMotion()

  const [contracts, setContracts] = useState([])
  const [reminderIds, setReminderIds] = useState(() => new Set())
  const [role, setRole] = useState('Admin')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [bucketFilter, setBucketFilter] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedId, setSelectedId] = useState(null)

  const [renewTarget, setRenewTarget] = useState(null)
  const [newExpiryDate, setNewExpiryDate] = useState('')
  const [renewError, setRenewError] = useState('')
  const [renewBusy, setRenewBusy] = useState(false)
  const [notice, setNotice] = useState('')

  const loadData = useCallback(() => {
    setLoading(true)
    setLoadError('')
    return Promise.all([getContracts(), getReminderContractIds(), getDemoRole()])
      .then(([list, reminders, storedRole]) => {
        const safe = Array.isArray(list) ? list : []
        setContracts(safe)
        setReminderIds(new Set(Array.isArray(reminders) ? reminders.map(String) : []))
        setRole(storedRole)
        const enriched = enrichRenewals(safe)
        setSelectedId((prev) => {
          if (prev && enriched.some((item) => item.id === prev)) return prev
          return enriched[0]?.id || null
        })
      })
      .catch(() => {
        setContracts([])
        setLoadError('Could not load renewal schedule. Please try again.')
      })
      .finally(() => {
        setLoading(false)
      })
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  useEffect(() => {
    if (!renewTarget) return
    const handleEsc = (event) => {
      if (event.key === 'Escape' && !renewBusy) {
        setRenewTarget(null)
        setRenewError('')
      }
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [renewTarget, renewBusy])

  const renewals = useMemo(() => enrichRenewals(contracts), [contracts])
  const counts = useMemo(() => computeRenewalCounts(renewals), [renewals])
  const months = useMemo(() => getNext12Months(), [])

  const filteredRenewals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return renewals.filter((item) => {
      const matchesBucket = bucketFilter === 'All' || item.bucket === bucketFilter
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.counterparty.toLowerCase().includes(q)
      return matchesBucket && matchesSearch
    })
  }, [renewals, bucketFilter, searchQuery])

  const canRenew = can(role, 'renew')
  const allowedRenewRoles = getRolesWithAction('renew')
  const renewRoleHint =
    allowedRenewRoles.length <= 1
      ? allowedRenewRoles[0] || 'Admin'
      : `${allowedRenewRoles.slice(0, -1).join(', ')} or ${allowedRenewRoles[allowedRenewRoles.length - 1]}`

  const handleRoleChange = async (event) => {
    const nextRole = event.target.value
    setRole(nextRole)
    await setDemoRole(nextRole)
  }

  const handleToggleReminder = async (item) => {
    const key = String(item.id)
    const nextEnabled = !reminderIds.has(key)
    try {
      const updatedIds = await setContractReminder(item.id, nextEnabled)
      setReminderIds(new Set(updatedIds.map(String)))
      setNotice(
        nextEnabled
          ? `Reminder set for ${item.name}.`
          : `Reminder removed for ${item.name}.`
      )
    } catch (err) {
      setNotice(err?.message || 'Could not update reminder.')
    }
  }

  const handleOpenRenewModal = (item) => {
    if (!canRenew) return
    setRenewTarget(item)
    setNewExpiryDate(addOneYearIso(item.expiryDate))
    setRenewError('')
  }

  const handleConfirmRenew = async (event) => {
    event.preventDefault()
    if (!renewTarget) return
    if (!isStrictlyLaterDate(newExpiryDate, renewTarget.expiryDate)) {
      setRenewError(
        `New expiry date must be later than ${formatDisplayDate(renewTarget.expiryDate)}.`
      )
      return
    }
    setRenewBusy(true)
    setRenewError('')
    try {
      const updated = await updateContractExpiry(renewTarget.id, newExpiryDate)
      setContracts((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      )
      setSelectedId(updated.id)
      setNotice(
        `${updated.name} renewed through ${formatDisplayDate(updated.expiryDate)}.`
      )
      setRenewTarget(null)
    } catch (err) {
      setRenewError(err?.message || 'Could not update expiry date.')
    } finally {
      setRenewBusy(false)
    }
  }

  const entranceItem = getEntranceVariants(prefersReducedMotion)
  const buttonMotion = getButtonMotion(prefersReducedMotion)

  return (
    <motion.div variants={workspaceStagger} initial="hidden" animate="show" className="space-y-6 pb-10 sm:space-y-8 sm:pb-12">
      {/* Header */}
      <div className="flex flex-col gap-5 mb-6 border-b border-black/10 pb-6 sm:mb-8 sm:pb-8 md:flex-row md:items-end md:justify-between">
        <motion.div variants={entranceItem}>
          <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8B001C]">
            Contract Flow
          </p>
          <h1 className="mt-1 font-['Instrument_Serif',serif] text-[clamp(2.25rem,8vw,3rem)] leading-[1.06] font-normal tracking-[-0.02em] text-[#0A0A0A]">
            RenewRadar
          </h1>
          <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
            Know what expires next, before it does.
          </p>
        </motion.div>

        <motion.div variants={entranceItem} className="relative w-full sm:w-64">
          <Search
            size={15}
            strokeWidth={1.9}
            className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-neutral-400"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search renewals..."
            aria-label="Search upcoming renewals"
            className="w-full rounded-full border border-neutral-200 bg-neutral-50 py-3.5 pr-5 pl-11 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#141413] placeholder-neutral-400 outline-none transition-colors duration-200 focus:border-[#8B001C] focus:bg-white"
          />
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
              <BellRing size={16} strokeWidth={2} className="shrink-0 text-emerald-700" />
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

      {/* 3 Filter Cards — Count-up + Float + Hover Tilt */}
      <motion.div
        variants={entranceItem}
        className="grid grid-cols-1 gap-5 sm:gap-6 sm:grid-cols-3"
      >
        {BUCKET_CARDS.map(({ id, label, subtitle, icon: Icon }, idx) => {
          const count = counts[id] ?? 0
          const isActive = bucketFilter === id
          return (
            <motion.div key={id} {...getCardFloatProps(idx, prefersReducedMotion)}>
              <motion.button
                type="button"
                onClick={() => setBucketFilter((prev) => (prev === id ? 'All' : id))}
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
                  <span
                    className={`font-['Instrument_Serif',serif] text-4xl leading-none font-normal tabular-nums transition-colors duration-300 ${
                      isActive ? 'text-white' : 'text-[#0A0A0A] group-hover:text-white'
                    }`}
                  >
                    {loading ? '—' : <CountUpNumber value={count} reduced={prefersReducedMotion} />}
                  </span>
                </div>
                <p className="mt-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold">
                  {label}
                </p>
                <p
                  className={`mt-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs transition-colors duration-300 ${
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
        <div className="mt-8 flex min-h-[380px] items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 px-6 py-16 text-center font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
          Loading renewal radar...
        </div>
      ) : loadError ? (
        <div className="mt-8 flex min-h-[380px] flex-col items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 px-6 py-16 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#8B001C]/10 text-[#8B001C]">
            <AlertCircle size={20} strokeWidth={1.8} />
          </span>
          <p className="mt-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
            {loadError}
          </p>
          <motion.button
            type="button"
            onClick={loadData}
            {...buttonMotion}
            className={`mt-4 rounded-full bg-[#8B001C] px-5 py-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-white hover:bg-[#0A0A0A] ${MAROON_GLOW_HOVER}`}
          >
            Retry
          </motion.button>
        </div>
      ) : renewals.length === 0 ? (
        <div className="mt-8 flex min-h-[380px] flex-col items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 px-6 py-16 text-center">
          <Calendar size={24} strokeWidth={1.6} className="text-neutral-400" />
          <p className="mt-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
            No contracts tracked yet
          </p>
          <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57]">
            Contracts with expiry dates will appear on the radar automatically.
          </p>
        </div>
      ) : (
        <>
          {/* Two Columns: Solid Black Renewal Countdown (Left) + Upcoming Renewals List (Right) */}
          <motion.div
            variants={entranceItem}
            className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-stretch"
          >
            {/* Left: Solid Black Renewal Countdown Card */}
            <section
              aria-label="Renewal countdown"
              className="flex min-w-0 flex-col rounded-3xl border border-white/10 bg-[#0A0A0A] p-6 text-white shadow-[0_24px_60px_-20px_rgba(0,0,0,0.5)] xl:col-span-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="font-['Instrument_Serif',serif] text-2xl font-normal text-white">
                    Renewal countdown
                  </h2>
                  <p className="mt-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] text-white/55">
                    Shorter bar means it expires sooner
                  </p>
                </div>
                <span className="shrink-0 rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-medium text-white/75 tabular-nums">
                  {renewals.length} tracked
                </span>
              </div>

              {/* Shared Scale Header */}
              <div className="mt-5">
                <div className="mb-2 grid grid-cols-4 font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-medium text-white/45">
                  <span>Today</span>
                  <span className="text-center">30d</span>
                  <span className="text-center">60d</span>
                  <span className="flex justify-between">
                    <span className="-translate-x-1/2">90d</span>
                    <span>Later</span>
                  </span>
                </div>

                {/* Rows with Faint Vertical Guide Lines */}
                <div className="relative space-y-3">
                  {/* Faint Guide Lines (0%, 25%, 50%, 75%, 100%) */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 grid grid-cols-4"
                  >
                    <div className="border-l border-white/10" />
                    <div className="border-l border-white/10" />
                    <div className="border-l border-white/10" />
                    <div className="border-x border-white/10" />
                  </div>

                  {renewals.map((item, idx) => {
                    const isSelected = selectedId === item.id
                    const isOverdue = item.daysLeft !== null && item.daysLeft < 0
                    const isDue30 =
                      item.daysLeft !== null && item.daysLeft >= 0 && item.daysLeft <= 30

                    let barFraction = 0.96
                    let barColor = '#52525B' // Later grey
                    if (item.daysLeft === null || item.daysLeft > 90) {
                      barFraction = 0.96
                      barColor = '#52525B'
                    } else if (item.daysLeft <= 0) {
                      barFraction = 0.08
                      barColor = '#D61F45'
                    } else if (item.daysLeft <= 30) {
                      barFraction = Math.max(0.08, (item.daysLeft / 30) * 0.25)
                      barColor = '#D61F45' // bright maroon-red
                    } else if (item.daysLeft <= 60) {
                      barFraction = 0.25 + ((item.daysLeft - 30) / 30) * 0.25
                      barColor = '#A30021' // maroon
                    } else {
                      barFraction = 0.5 + ((item.daysLeft - 60) / 30) * 0.25
                      barColor = '#5E0012' // dark maroon
                    }

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedId(item.id)}
                        aria-pressed={isSelected}
                        className={`relative z-10 w-full rounded-2xl border p-3.5 text-left transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D61F45] ${
                          isSelected
                            ? 'border-[#D61F45] bg-[#8B001C]/20'
                            : 'border-white/10 bg-white/[0.04] hover:border-white/30'
                        }`}
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-white">
                              {item.name}
                            </p>
                            <p className="truncate font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] text-white/55">
                              {item.counterparty}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p
                              className={`font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold tabular-nums ${
                                isOverdue || isDue30 ? 'text-[#FF8A9E]' : 'text-white'
                              }`}
                            >
                              {item.daysLeft === null ? (
                                'No date'
                              ) : isOverdue ? (
                                'Overdue'
                              ) : item.daysLeft === 0 ? (
                                'Due today'
                              ) : (
                                <>
                                  <CountUpNumber
                                    value={item.daysLeft}
                                    reduced={prefersReducedMotion}
                                  />{' '}
                                  {item.daysLeft === 1 ? 'day left' : 'days left'}
                                </>
                              )}
                            </p>
                            <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10px] text-white/45 tabular-nums">
                              {formatDisplayDate(item.expiryDate)}
                            </p>
                          </div>
                        </div>

                        {/* Horizontal Countdown Bar */}
                        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                          <motion.div
                            initial={prefersReducedMotion ? false : { scaleX: 0 }}
                            animate={
                              (isDue30 || isOverdue) && !prefersReducedMotion
                                ? { scaleX: barFraction, opacity: [1, 0.55, 1] }
                                : { scaleX: barFraction, opacity: 1 }
                            }
                            transition={
                              (isDue30 || isOverdue) && !prefersReducedMotion
                                ? {
                                    scaleX: {
                                      duration: 0.7,
                                      delay: idx * 0.08,
                                      ease: EASE_LUXURY,
                                    },
                                    opacity: {
                                      duration: 2.2,
                                      repeat: Infinity,
                                      ease: 'easeInOut',
                                    },
                                  }
                                : {
                                    duration: prefersReducedMotion ? 0 : 0.7,
                                    delay: prefersReducedMotion ? 0 : idx * 0.08,
                                    ease: EASE_LUXURY,
                                  }
                            }
                            className="h-full w-full origin-left rounded-full"
                            style={{ backgroundColor: barColor }}
                          />
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Legend */}
              <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-white/10 pt-4 font-['Plus_Jakarta_Sans',sans-serif] text-[10px] text-white/55">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#D61F45]" />
                  0–30d
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#A30021]" />
                  31–60d
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#5E0012]" />
                  61–90d
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#52525B]" />
                  Later
                </span>
              </div>
            </section>

            {/* Right: Upcoming Renewals List */}
            <section
              aria-label="Upcoming renewals"
              className="flex flex-col rounded-3xl border border-neutral-200 bg-white p-5 shadow-[0_8px_28px_-16px_rgba(0,0,0,0.08)] sm:p-6 xl:col-span-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 pb-4">
                <div>
                  <h2 className="font-['Instrument_Serif',serif] text-2xl font-normal text-[#0A0A0A]">
                    Upcoming renewals
                  </h2>
                  <p className="mt-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57]">
                    {filteredRenewals.length} shown
                    {bucketFilter !== 'All' ? ` · ${bucketFilter} days` : ''}
                    {counts.Overdue > 0 ? ` · ${counts.Overdue} overdue` : ''}
                    {counts.Later > 0 ? ` · ${counts.Later} later` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {bucketFilter !== 'All' && (
                    <button
                      type="button"
                      onClick={() => setBucketFilter('All')}
                      className="rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#141413] hover:border-[#8B001C] hover:text-[#8B001C]"
                    >
                      Show all
                    </button>
                  )}

                  <span className="inline-flex items-center rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#141413]">
                    Role: <strong className="ml-1 font-semibold text-[#8B001C]">{role}</strong>
                  </span>
                </div>
              </div>

              {filteredRenewals.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center px-4 py-14 text-center">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-400">
                    <SearchX size={19} strokeWidth={1.7} />
                  </span>
                  <p className="mt-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
                    No renewals in this window
                  </p>
                  <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57]">
                    Clear the window filter or search query to view all contracts.
                  </p>
                </div>
              ) : (
                <div className="mt-4 flex flex-col gap-3">
                  {filteredRenewals.map((item, idx) => {
                    const isSelected = selectedId === item.id
                    const isReminded = reminderIds.has(String(item.id))
                    return (
                      <motion.div
                        key={item.id}
                        layout={!prefersReducedMotion}
                        initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 22 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{
                          ...LUXURY_SPRING,
                          opacity: { duration: 0.35, delay: Math.min(idx * 0.06, 0.25) },
                        }}
                        className={`relative rounded-2xl border p-4 transition-colors duration-200 ${
                          isSelected
                            ? 'border-[#8B001C] text-white'
                            : 'border-neutral-200 bg-neutral-50/75 text-[#0A0A0A] hover:border-[#8B001C]'
                        }`}
                      >
                        {isSelected && (
                          <motion.span
                            layoutId="renewradar-active-row"
                            transition={LUXURY_SPRING}
                            className="pointer-events-none absolute inset-0 rounded-2xl bg-[#8B001C] shadow-[0_12px_28px_-12px_rgba(139,0,28,0.55)]"
                          />
                        )}

                        <div className="relative z-10 flex flex-col gap-3">
                          {/* Selectable Header Row (button) */}
                          <button
                            type="button"
                            onClick={() => setSelectedId(item.id)}
                            aria-pressed={isSelected}
                            className="flex w-full items-start justify-between gap-3 text-left focus:outline-none"
                          >
                            <div className="min-w-0">
                              <h3
                                className={`font-['Instrument_Serif',serif] text-2xl leading-tight font-normal ${
                                  isSelected ? 'text-white' : 'text-[#0A0A0A]'
                                }`}
                              >
                                {item.name}
                              </h3>
                              <p
                                className={`mt-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs ${
                                  isSelected ? 'text-white/80' : 'text-[#5C5B57]'
                                }`}
                              >
                                {item.counterparty} · Expires{' '}
                                <span className="tabular-nums">
                                  {formatDisplayDate(item.expiryDate)}
                                </span>
                              </p>
                            </div>
                            <RenewalBadge
                              bucket={item.bucket}
                              label={item.badgeLabel}
                              inverted={isSelected}
                            />
                          </button>

                          {/* Sibling Action Buttons */}
                          <div
                            className={`flex flex-wrap items-center justify-between gap-2 border-t pt-3 ${
                              isSelected ? 'border-white/20' : 'border-neutral-200'
                            }`}
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <motion.button
                                type="button"
                                onClick={() => handleToggleReminder(item)}
                                {...buttonMotion}
                                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold transition-colors ${
                                  isSelected
                                    ? isReminded
                                      ? 'border-white bg-white text-[#8B001C]'
                                      : 'border-white/30 bg-white/10 text-white hover:bg-white hover:text-[#8B001C]'
                                    : isReminded
                                      ? 'border-[#8B001C] bg-[#8B001C]/10 text-[#8B001C]'
                                      : 'border-neutral-200 bg-white text-[#141413] hover:border-[#8B001C] hover:text-[#8B001C]'
                                }`}
                              >
                                {isReminded ? (
                                  <BellRing size={13} strokeWidth={2} />
                                ) : (
                                  <Bell size={13} strokeWidth={2} />
                                )}
                                <span>{isReminded ? 'Reminder set' : 'Remind me'}</span>
                              </motion.button>

                              <motion.button
                                type="button"
                                disabled={!canRenew}
                                onClick={() => handleOpenRenewModal(item)}
                                {...(canRenew ? buttonMotion : {})}
                                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                                  isSelected
                                    ? 'bg-white text-[#0A0A0A] hover:bg-neutral-100'
                                    : `bg-[#0A0A0A] text-white hover:bg-[#8B001C] ${
                                        canRenew ? MAROON_GLOW_HOVER : ''
                                      }`
                                }`}
                              >
                                <RefreshCw size={12.5} strokeWidth={2} />
                                <span>Mark renewed</span>
                              </motion.button>
                            </div>

                            {!canRenew && (
                              <span
                                className={`font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] ${
                                  isSelected ? 'text-white/75' : 'text-[#5C5B57]'
                                }`}
                              >
                                Needs {renewRoleHint}
                              </span>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    )
                  })}
                </div>
              )}
            </section>
          </motion.div>

          {/* Below: 12-Month Timeline */}
          <motion.section
            variants={entranceItem}
            aria-label="12-month renewal timeline"
            className="mt-8 rounded-3xl border border-neutral-200 bg-white p-6 shadow-[0_8px_28px_-16px_rgba(0,0,0,0.08)] sm:p-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-['Instrument_Serif',serif] text-2xl font-normal text-[#0A0A0A]">
                  12-month timeline
                </h2>
                <p className="mt-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57]">
                  Renewal markers plotted across the next 12 months (contracts beyond 12 months sit at the right edge).
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium text-[#5C5B57]">
                <CalendarCheck2 size={13} strokeWidth={1.9} className="text-[#8B001C]" />
                {months[0]?.label} {months[0]?.year} — {months[11]?.label} {months[11]?.year}
              </span>
            </div>

            <div className="mt-8 overflow-x-auto pb-2">
              <div className="min-w-[680px]">
                {/* Marker Lane — dynamic height so stacked overlapping lanes never clip */}
                {(() => {
                  const maxLane = renewals.reduce(
                    (max, item) => Math.max(max, item.timelineLane || 0),
                    0
                  )
                  const laneHeight = 68 + maxLane * 34
                  return (
                    <div className="relative" style={{ height: laneHeight }}>
                      {/* Horizontal Baseline Track drawing left to right */}
                      <div
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-3 h-[2px] rounded-full bg-neutral-200"
                      />
                      <motion.div
                        aria-hidden="true"
                        initial={prefersReducedMotion ? { scaleX: 1 } : { scaleX: 0 }}
                        whileInView={{ scaleX: 1 }}
                        viewport={{ once: true, amount: 0.3 }}
                        transition={{ duration: 0.8, ease: EASE_LUXURY }}
                        className="absolute inset-x-0 bottom-3 h-[2px] origin-left rounded-full bg-[#8B001C]"
                      />

                      {/* Renewal Markers */}
                      {renewals.map((item) => {
                        const isSelected = selectedId === item.id
                        const pct = `${(item.timelineFraction * 100).toFixed(2)}%`
                        const labelLift = 12 + (item.timelineLane || 0) * 30
                        return (
                          <motion.button
                            key={item.id}
                            type="button"
                            layout={!prefersReducedMotion}
                            transition={LUXURY_SPRING}
                            onClick={() => setSelectedId(item.id)}
                            style={{ left: pct }}
                            title={`${item.name} · ${item.exactDaysLabel}`}
                            aria-label={`${item.name}, expires ${formatDisplayDate(item.expiryDate)}`}
                            aria-pressed={isSelected}
                            className="group absolute bottom-1 flex -translate-x-1/2 flex-col items-center focus:outline-none"
                          >
                            <span
                              style={{ marginBottom: labelLift }}
                              className={`whitespace-nowrap rounded-full px-2 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-semibold transition-colors ${
                                isSelected
                                  ? 'bg-[#8B001C] text-white shadow-sm'
                                  : 'border border-neutral-200 bg-white text-[#141413] group-hover:border-[#8B001C] group-hover:text-[#8B001C]'
                              }`}
                            >
                              {getShortLabel(item.name)}
                              {item.isBeyondYear ? ' (Later)' : ''}
                            </span>
                            {(item.timelineLane || 0) > 0 && (
                              <span
                                aria-hidden="true"
                                style={{ height: labelLift }}
                                className="absolute bottom-4 w-px bg-neutral-300"
                              />
                            )}
                            <span className="relative flex h-4 w-4 items-center justify-center">
                              {item.isUrgent && !prefersReducedMotion && (
                                <motion.span
                                  aria-hidden="true"
                                  animate={{ scale: [1, 1.9, 1], opacity: [0.55, 0, 0.55] }}
                                  transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                                  className="absolute inset-0 rounded-full bg-[#8B001C]"
                                />
                              )}
                              <span
                                className={`relative z-10 h-3.5 w-3.5 rounded-full border-2 border-white shadow-sm transition-transform duration-200 group-hover:scale-125 ${
                                  isSelected ? 'scale-125 bg-[#0A0A0A]' : 'bg-[#8B001C]'
                                }`}
                              />
                            </span>
                          </motion.button>
                        )
                      })}
                    </div>
                  )
                })()}

                {/* 12 Month Labels */}
                <div className="mt-2 grid grid-cols-12 text-center">
                  {months.map((month) => (
                    <span
                      key={month.key}
                      className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium text-[#5C5B57]"
                    >
                      {month.label}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </motion.section>
        </>
      )}

      {/* Mark Renewed Modal */}
      <AnimatePresence>
        {renewTarget && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="renewradar-modal-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-5 sm:p-6"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: EASE_LUXURY }}
              onClick={() => {
                if (!renewBusy) {
                  setRenewTarget(null)
                  setRenewError('')
                }
              }}
              className="absolute inset-0 bg-black/65 backdrop-blur-sm"
            />
            <motion.form
              onSubmit={handleConfirmRenew}
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95 }}
              animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.24, ease: EASE_LUXURY }}
              className="relative z-10 w-full max-w-md rounded-[28px] bg-white p-6 text-[#0A0A0A] shadow-2xl sm:p-8"
            >
              <h3
                id="renewradar-modal-title"
                className="font-['Instrument_Serif',serif] text-3xl font-normal text-[#0A0A0A]"
              >
                Mark renewed
              </h3>
              <p className="mt-2 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
                Choose a new expiry date for{' '}
                <strong className="font-semibold text-[#0A0A0A]">{renewTarget.name}</strong>{' '}
                (currently {formatDisplayDate(renewTarget.expiryDate)}).
              </p>

              <div className="mt-5">
                <label
                  htmlFor="renew-new-expiry"
                  className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold uppercase tracking-[0.14em] text-[#5C5B57]"
                >
                  New expiry date
                </label>
                <input
                  id="renew-new-expiry"
                  type="date"
                  min={addOneDayIso(renewTarget.expiryDate)}
                  value={newExpiryDate}
                  onChange={(event) => {
                    setNewExpiryDate(event.target.value)
                    if (renewError) setRenewError('')
                  }}
                  required
                  className="mt-2 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#0A0A0A] outline-none focus:border-[#8B001C] focus:bg-white"
                />
              </div>

              {renewError && (
                <p
                  role="alert"
                  className="mt-3 rounded-xl border border-[#8B001C]/30 bg-[#8B001C]/10 px-4 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#8B001C]"
                >
                  {renewError}
                </p>
              )}

              <div className="mt-6 flex justify-end gap-3">
                <motion.button
                  type="button"
                  disabled={renewBusy}
                  onClick={() => {
                    setRenewTarget(null)
                    setRenewError('')
                  }}
                  {...buttonMotion}
                  className="rounded-full border border-neutral-200 px-5 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-[#141413] hover:border-[#0A0A0A] disabled:opacity-50"
                >
                  Cancel
                </motion.button>
                <motion.button
                  type="submit"
                  disabled={renewBusy}
                  {...buttonMotion}
                  className={`rounded-full bg-[#8B001C] px-6 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white transition-colors hover:bg-[#0A0A0A] disabled:opacity-50 ${MAROON_GLOW_HOVER}`}
                >
                  {renewBusy ? 'Saving...' : 'Save renewal'}
                </motion.button>
              </div>
            </motion.form>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
