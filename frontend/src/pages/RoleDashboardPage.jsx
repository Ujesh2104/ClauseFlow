import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  BellRing,
  Clock,
  FilePenLine,
  FileSearch,
  FileText,
  GitPullRequestArrow,
  History,
  KeyRound,
  ShieldAlert,
  ShieldCheck,
  Users,
  XCircle,
} from 'lucide-react'
import { getCurrentUser } from '../services/auth'
import { getContracts } from '../services/contracts'
import { getMembers } from '../services/roles'
import { getAllClausesMap, getPlaybookRules } from '../services/clauses'
import { getAuditLog } from '../services/auditLog'
import { canAccessRoute } from '../services/roles'
import { evaluatePlaybookRules } from '../utils/playbook'
import { enrichRenewals } from '../utils/renewals'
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

function getGreeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

function formatTime(iso) {
  if (!iso) return ''
  return formatDate(iso)
}

export default function RoleDashboardPage({ role }) {
  const prefersReducedMotion = useReducedMotion()
  const user = getCurrentUser()
  const firstName = (user?.name || 'there').trim().split(/\s+/)[0]

  const [contracts, setContracts] = useState([])
  const [members, setMembers] = useState([])
  const [clausesMap, setClausesMap] = useState({})
  const [rules, setRules] = useState({})
  const [auditEntries, setAuditEntries] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const abortRef = useRef(null)

  const loadDashboard = useCallback((forceRefresh = false) => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setLoading(true)
    setError('')
    return Promise.all([
      getContracts({ force: forceRefresh, signal: controller.signal }),
      role === 'Admin' ? getMembers() : Promise.resolve([]),
      canAccessRoute(role, '/features/risklens') ? getAllClausesMap() : Promise.resolve({}),
      canAccessRoute(role, '/features/ruleguard') ? getPlaybookRules() : Promise.resolve({}),
    ])
      .then(async ([contractList, memberList, cMap, playbookRules]) => {
        if (controller.signal.aborted) return
        const safeContracts = Array.isArray(contractList) ? contractList : []
        setContracts(safeContracts)
        setMembers(Array.isArray(memberList) ? memberList : [])
        setClausesMap(cMap || {})
        setRules(playbookRules || {})
        if (canAccessRoute(role, '/features/audit-trail')) {
          const log = await getAuditLog(safeContracts)
          if (!controller.signal.aborted) {
            setAuditEntries(Array.isArray(log) ? log : [])
          }
        } else {
          setAuditEntries([])
        }
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.name === 'AbortError') return
        setError(err?.message || 'Could not load dashboard summary. Please try again.')
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })
  }, [role])

  useEffect(() => {
    loadDashboard(false)
    return () => {
      abortRef.current?.abort()
    }
  }, [loadDashboard])

  const data = useMemo(() => {
    if (role === 'Admin') {
      const counts = { Admin: 0, Legal: 0, Sales: 0 }
      for (const m of members) {
        if (counts[m.role] !== undefined) counts[m.role] += 1
      }
      return {
        eyebrow: 'Admin Dashboard',
        subtitle: 'Workspace overview across contracts, members, and activity.',
        cards: [
          {
            label: 'Total contracts',
            value: contracts.length,
            subtitle: 'Active contracts',
            icon: FileText,
          },
          {
            label: 'Members',
            value: members.length,
            subtitle: `Admin ${counts.Admin} · Legal ${counts.Legal} · Sales ${counts.Sales}`,
            icon: Users,
          },
          {
            label: 'Recent activity',
            value: auditEntries.length,
            subtitle: 'Recent workspace events',
            icon: History,
          },
        ],
        attentionTitle: 'Needs your attention',
        attentionItems: auditEntries.slice(0, 5).map((entry) => ({
          id: entry.id,
          title: entry.action,
          subtitle: `${entry.target} · By ${entry.actor}`,
          meta: formatTime(entry.when),
          to: '/features/audit-trail',
        })),
        emptyText: 'No recent workspace activity recorded yet.',
        quickLinks: [
          { label: 'RoleKey', desc: 'Manage roles & members', to: '/features/role-based-access', icon: KeyRound },
          { label: 'PulseBoard', desc: 'Portfolio & risk overview', to: '/features/portfolio-analytics', icon: BarChart3 },
          { label: 'TrustLog', desc: 'Full activity timeline', to: '/features/audit-trail', icon: History },
        ],
      }
    }

    if (role === 'Legal') {
      const pendingApprovals = contracts.filter((c) => c.status === 'In Review')
      let highRiskCount = 0
      let failedRulesCount = 0
      const attention = []

      for (const c of contracts) {
        const list = clausesMap[c.id] || []
        const high = list.filter((cl) => cl.risk === 'High').length
        const evalRes = evaluatePlaybookRules(list, rules)
        highRiskCount += high
        failedRulesCount += evalRes.failedCount

        if (c.status === 'In Review' || high > 0 || evalRes.failedCount > 0) {
          const tags = []
          if (c.status === 'In Review') tags.push('Pending approval')
          if (high > 0) tags.push(`${high} high-risk`)
          if (evalRes.failedCount > 0) tags.push(`${evalRes.failedCount} failed rule${evalRes.failedCount === 1 ? '' : 's'}`)
          attention.push({
            id: c.id,
            title: c.name,
            subtitle: `${c.counterparty} · ${tags.join(' · ')}`,
            meta: c.status,
            to: c.status === 'In Review' ? '/features/flowgate' : '/features/risklens',
          })
        }
      }

      return {
        eyebrow: 'Legal Dashboard',
        subtitle: 'Track approvals, high-risk clauses, and playbook checks.',
        cards: [
          {
            label: 'Pending approvals',
            value: pendingApprovals.length,
            subtitle: 'Contracts In Review',
            icon: FileSearch,
          },
          {
            label: 'High-risk clauses',
            value: highRiskCount,
            subtitle: 'Flagged by RiskLens',
            icon: ShieldAlert,
          },
          {
            label: 'Failed rules',
            value: failedRulesCount,
            subtitle: 'Flagged by RuleGuard',
            icon: XCircle,
          },
        ],
        attentionTitle: 'Needs your attention',
        attentionItems: attention,
        emptyText: 'All caught up — no pending approvals or risk alerts.',
        quickLinks: [
          { label: 'FlowGate', desc: 'Approve or send back', to: '/features/flowgate', icon: GitPullRequestArrow },
          { label: 'RiskLens', desc: 'Inspect flagged clauses', to: '/features/risklens', icon: ShieldAlert },
          { label: 'RuleGuard', desc: 'Review playbook rules', to: '/features/ruleguard', icon: ShieldCheck },
        ],
      }
    }

    // Sales Dashboard
    const drafts = contracts.filter((c) => c.status === 'Draft')
    const inReview = contracts.filter((c) => c.status === 'In Review')
    const renewals = enrichRenewals(contracts)
    const upcomingRenewals = renewals.filter(
      (r) => r.bucket === 'Overdue' || r.bucket === '0-30'
    )

    const attention = [
      ...drafts.map((c) => ({
        id: `d-${c.id}`,
        title: c.name,
        subtitle: `${c.counterparty} · Ready to submit for review`,
        meta: 'Draft',
        to: '/features/flowgate',
      })),
      ...inReview.map((c) => ({
        id: `r-${c.id}`,
        title: c.name,
        subtitle: `${c.counterparty} · Waiting on Legal review`,
        meta: 'In Review',
        to: '/features/flowgate',
      })),
      ...upcomingRenewals.map((r) => ({
        id: `u-${r.id}`,
        title: r.name,
        subtitle: `${r.counterparty} · ${r.exactDaysLabel}`,
        meta: r.badgeLabel,
        to: '/features/renewradar',
      })),
    ]

    return {
      eyebrow: 'Sales Dashboard',
      subtitle: 'Monitor drafts, deals in review, and upcoming renewals.',
      cards: [
        {
          label: 'Drafts',
          value: drafts.length,
          subtitle: 'Ready to submit',
          icon: FilePenLine,
        },
        {
          label: 'Contracts in review',
          value: inReview.length,
          subtitle: 'With Legal team',
          icon: FileSearch,
        },
        {
          label: 'Upcoming renewals',
          value: upcomingRenewals.length,
          subtitle: 'Due within 30 days',
          icon: Clock,
        },
      ],
      attentionTitle: 'Needs your attention',
      attentionItems: attention,
      emptyText: 'No drafts, reviews, or urgent renewals right now.',
      quickLinks: [
        { label: 'ClauseVault', desc: 'Open your contracts', to: '/features/clausevault', icon: FileText },
        { label: 'FlowGate', desc: 'Submit & track approvals', to: '/features/flowgate', icon: GitPullRequestArrow },
        { label: 'RenewRadar', desc: 'Check expiry timeline', to: '/features/renewradar', icon: BellRing },
      ],
    }
  }, [role, contracts, members, clausesMap, rules, auditEntries])

  const entranceItem = getEntranceVariants(prefersReducedMotion)
  const buttonMotion = getButtonMotion(prefersReducedMotion)

  return (
    <motion.div variants={workspaceStagger} initial="hidden" animate="show" className="space-y-6 pb-10 sm:space-y-8 sm:pb-12">
      {/* Greeting Header */}
      <div className="flex flex-col gap-4 mb-6 border-b border-black/10 pb-6 sm:mb-8 sm:pb-8 sm:flex-row sm:items-end sm:justify-between">
        <motion.div variants={entranceItem}>
          <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8B001C]">
            {data.eyebrow}
          </p>
          <h1 className="mt-1 font-['Instrument_Serif',serif] text-[clamp(2.25rem,8vw,3rem)] leading-[1.06] font-normal tracking-[-0.02em] text-[#0A0A0A]">
            {getGreeting()}, {firstName}
          </h1>
          <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
            {data.subtitle}
          </p>
        </motion.div>

        <motion.span
          variants={entranceItem}
          className="inline-flex w-fit items-center rounded-full bg-[#8B001C] px-4 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold uppercase tracking-[0.14em] text-white"
        >
          {role}
        </motion.span>
      </div>

      {/* 3 Count Cards */}
      <motion.div
        variants={entranceItem}
        className="grid grid-cols-1 gap-5 sm:gap-6 sm:grid-cols-3"
      >
        {data.cards.map(({ label, value, subtitle, icon: Icon }, idx) => (
          <motion.div key={label} {...getCardFloatProps(idx, prefersReducedMotion)}>
            <motion.div
              {...getCardTiltProps(idx, prefersReducedMotion)}
              className="rounded-2xl border border-neutral-200 bg-neutral-50/85 p-5 sm:p-6 shadow-[0_8px_28px_-14px_rgba(0,0,0,0.12)]"
            >
              <div className="flex items-start justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#8B001C] shadow-sm">
                  <Icon size={18} strokeWidth={1.9} />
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
        <div className="mt-8 flex min-h-[260px] items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
          Loading dashboard...
        </div>
      ) : error ? (
        <div className="mt-8 flex min-h-[260px] flex-col items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 text-center">
          <AlertCircle size={22} className="text-[#8B001C]" />
          <p className="mt-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
            {error}
          </p>
          <motion.button
            type="button"
            onClick={() => loadDashboard(true)}
            {...buttonMotion}
            className={`mt-4 rounded-full bg-[#8B001C] px-5 py-2 text-xs font-semibold text-white ${MAROON_GLOW_HOVER}`}
          >
            Retry
          </motion.button>
        </div>
      ) : (
        <motion.div
          variants={entranceItem}
          className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start"
        >
          {/* Left: Needs your attention */}
          <section className="rounded-3xl border border-white/10 bg-[#0A0A0A] p-6 text-white shadow-[0_24px_60px_-20px_rgba(0,0,0,0.5)] xl:col-span-7">
            <h2 className="border-b border-white/10 pb-4 font-['Instrument_Serif',serif] text-3xl font-normal text-white">
              {data.attentionTitle}
            </h2>

            {data.attentionItems.length === 0 ? (
              <p className="py-12 text-center font-['Plus_Jakarta_Sans',sans-serif] text-sm text-white/55">
                {data.emptyText}
              </p>
            ) : (
              <ul className="mt-4 space-y-2.5">
                {data.attentionItems
                  .filter((item) => canAccessRoute(role, item.to))
                  .map((item) => (
                  <li key={item.id}>
                    <Link
                      to={item.to}
                      className="group flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3.5 transition-colors hover:border-[#8B001C] hover:bg-[#8B001C]/20"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white">
                          {item.title}
                        </p>
                        <p className="truncate font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/60">
                          {item.subtitle}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-medium text-white/80">
                        {item.meta}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Right: Quick links */}
          <section className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-[0_8px_28px_-16px_rgba(0,0,0,0.08)] xl:col-span-5">
            <h2 className="border-b border-neutral-200 pb-4 font-['Instrument_Serif',serif] text-2xl font-normal text-[#0A0A0A]">
              Quick links
            </h2>

            <div className="mt-4 flex flex-col gap-3">
              {data.quickLinks
                .filter((link) => canAccessRoute(role, link.to))
                .map(({ label, desc, to, icon: Icon }) => (
                <motion.div key={to} {...buttonMotion}>
                  <Link
                    to={to}
                    className={`group flex items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-neutral-50/75 p-4 transition-colors hover:border-[#8B001C] hover:bg-[#8B001C] hover:text-white ${MAROON_GLOW_HOVER}`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#8B001C] shadow-sm group-hover:bg-white/15 group-hover:text-white">
                        <Icon size={18} strokeWidth={1.9} />
                      </span>
                      <div>
                        <p className="font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A] group-hover:text-white">
                          {label}
                        </p>
                        <p className="font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57] group-hover:text-white/80">
                          {desc}
                        </p>
                      </div>
                    </div>
                    <ArrowRight
                      size={16}
                      className="text-neutral-400 transition-transform group-hover:translate-x-1 group-hover:text-white"
                    />
                  </Link>
                </motion.div>
              ))}
            </div>
          </section>
        </motion.div>
      )}
    </motion.div>
  )
}
