import { useCallback, useEffect, useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  BarChart3,
  Clock,
  Download,
  FileText,
  ShieldAlert,
  ShieldCheck,
  ShieldEllipsis,
} from 'lucide-react'
import { isDemoSession } from '../services/auth'
import { getContracts } from '../services/contracts'
import { getAllClausesMap } from '../services/clauses'
import { computeRenewalCounts, enrichRenewals } from '../utils/renewals'
import { generateClauseFlowPdf } from '../utils/pdfReport'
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

function HorizontalBarChart({ items, maxValue, reduced }) {
  const safeMax = Math.max(maxValue, 1)
  return (
    <div className="mt-4 space-y-3">
      {items.map((item) => (
        <div key={item.label}>
          <div className="mb-1 flex items-center justify-between font-['Plus_Jakarta_Sans',sans-serif] text-xs">
            <span className="font-medium text-[#141413]">{item.label}</span>
            <span className="font-semibold text-[#0A0A0A] tabular-nums">{item.value}</span>
          </div>
          <div className="h-3 w-full overflow-hidden rounded-full bg-neutral-100">
            <motion.div
              initial={reduced ? false : { scaleX: 0 }}
              animate={{ scaleX: item.value / safeMax }}
              transition={{ duration: 0.65, ease: EASE_LUXURY }}
              className="h-full origin-left rounded-full"
              style={{ backgroundColor: item.color }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

function TypeDonutChart({ items }) {
  const total = items.reduce((sum, i) => sum + i.value, 0) || 1
  const r = 46
  const circ = 2 * Math.PI * r
  let cumulative = 0

  return (
    <div className="mt-4 flex flex-wrap items-center gap-6">
      <svg viewBox="0 0 120 120" className="h-32 w-32 shrink-0 -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" stroke="#F4F4F5" strokeWidth="14" />
        {items.map((item) => {
          const dash = (item.value / total) * circ
          const offset = -cumulative
          cumulative += dash
          return (
            <circle
              key={item.label}
              cx="60"
              cy="60"
              r={r}
              fill="none"
              stroke={item.color}
              strokeWidth="14"
              strokeDasharray={`${dash} ${circ}`}
              strokeDashoffset={offset}
            />
          )
        })}
      </svg>

      <ul className="flex-1 space-y-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs">
        {items.map((item) => (
          <li key={item.label} className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              <span className="font-medium text-[#141413]">{item.label}</span>
            </span>
            <span className="font-semibold text-[#0A0A0A] tabular-nums">{item.value}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function PulseBoardPage() {
  const prefersReducedMotion = useReducedMotion()
  const demoMode = isDemoSession()

  const [contracts, setContracts] = useState([])
  const [clausesMap, setClausesMap] = useState({})
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [pdfBusy, setPdfBusy] = useState(false)
  const [pdfError, setPdfError] = useState('')

  const loadData = useCallback(() => {
    setLoading(true)
    setLoadError('')
    return Promise.all([getContracts(), getAllClausesMap()])
      .then(([list, map]) => {
        setContracts(Array.isArray(list) ? list : [])
        setClausesMap(map || {})
      })
      .catch(() => setLoadError('Could not load analytics data.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const analytics = useMemo(() => {
    const statusMap = { Draft: 0, 'In Review': 0, Approved: 0, Executed: 0 }
    const typeMap = {}
    for (const c of contracts) {
      const st = c.status === 'Signed' ? 'Executed' : c.status
      statusMap[st] = (statusMap[st] || 0) + 1
      typeMap[c.type] = (typeMap[c.type] || 0) + 1
    }

    const riskMap = { High: 0, Medium: 0, Low: 0 }
    for (const list of Object.values(clausesMap)) {
      for (const cl of list) {
        if (riskMap[cl.risk] !== undefined) riskMap[cl.risk] += 1
      }
    }

    const renewals = enrichRenewals(contracts)
    const expiryCounts = computeRenewalCounts(renewals)

    return {
      statusItems: [
        { label: 'Draft', value: statusMap.Draft, color: '#71717A' },
        { label: 'In Review', value: statusMap['In Review'], color: '#B80025' },
        { label: 'Approved', value: statusMap.Approved, color: '#141413' },
        { label: 'Executed', value: statusMap.Executed, color: '#059669' },
      ],
      typeItems: Object.entries(typeMap).map(([label, value], i) => {
        const TYPE_COLORS = {
          MSA: '#880826',
          SOW: '#0F172A',
          NDA: '#0D9488',
          Template: '#D97706',
        }
        const FALLBACK_COLORS = ['#880826', '#0F172A', '#0D9488', '#D97706', '#2563EB', '#64748B']
        return {
          label,
          value,
          color: TYPE_COLORS[label] || FALLBACK_COLORS[i % FALLBACK_COLORS.length],
        }
      }),
      riskItems: [
        { label: 'High risk', value: riskMap.High, color: '#8B001C' },
        { label: 'Medium risk', value: riskMap.Medium, color: '#D97706' },
        { label: 'Low risk', value: riskMap.Low, color: '#059669' },
      ],
      expiryItems: [
        { label: 'Overdue', value: expiryCounts.Overdue, color: '#8B001C' },
        { label: '0–30 days', value: expiryCounts['0-30'], color: '#B80025' },
        { label: '31–60 days', value: expiryCounts['31-60'], color: '#D97706' },
        { label: '61–90 days', value: expiryCounts['61-90'], color: '#141413' },
        { label: 'Later', value: expiryCounts.Later, color: '#71717A' },
      ],
      highRiskTotal: riskMap.High,
      executedTotal: statusMap.Executed,
      due30Total: expiryCounts['0-30'] + expiryCounts.Overdue,
    }
  }, [contracts, clausesMap])

  const handleDownloadPdf = async () => {
    setPdfBusy(true)
    setPdfError('')
    try {
      await generateClauseFlowPdf({
        title: 'PulseBoard Portfolio Analytics',
        subtitle: 'Summary counts and underlying tables behind every dashboard chart.',
        filenameSlug: 'pulseboard',
        summaryPairs: [
          { label: 'Total Contracts', value: String(contracts.length) },
          { label: 'Executed', value: String(analytics.executedTotal) },
          { label: 'High-Risk Clauses', value: String(analytics.highRiskTotal) },
          { label: 'Expiring ≤ 30 days', value: String(analytics.due30Total) },
        ],
        tables: [
          {
            heading: 'Contracts by Status',
            head: [['Status', 'Count']],
            body: analytics.statusItems.map((i) => [i.label, String(i.value)]),
          },
          {
            heading: 'Contracts by Type',
            head: [['Type', 'Count']],
            body: analytics.typeItems.map((i) => [i.label, String(i.value)]),
          },
          {
            heading: 'Clause Risk Distribution',
            head: [['Risk Level', 'Clauses']],
            body: analytics.riskItems.map((i) => [i.label, String(i.value)]),
          },
          {
            heading: 'Expiry Windows',
            head: [['Window', 'Contracts']],
            body: analytics.expiryItems.map((i) => [i.label, String(i.value)]),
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

  const summaryCards = [
    { label: 'Total contracts', value: contracts.length, subtitle: 'Active portfolio', icon: FileText },
    { label: 'Executed', value: analytics.executedTotal, subtitle: 'Completed agreements', icon: ShieldCheck },
    { label: 'High-risk clauses', value: analytics.highRiskTotal, subtitle: 'Across all contracts', icon: ShieldAlert },
    { label: 'Expiring ≤ 30d', value: analytics.due30Total, subtitle: 'Urgent renewal window', icon: Clock },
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
            PulseBoard
          </h1>
          <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
            Your portfolio at a glance—track agreement health, renewals, and risk.
          </p>
        </motion.div>

        <motion.button
          type="button"
          disabled={loading || pdfBusy || contracts.length === 0}
          onClick={handleDownloadPdf}
          {...(!pdfBusy ? buttonMotion : {})}
          className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#8B001C] px-5 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white hover:bg-[#0A0A0A] disabled:opacity-45 ${MAROON_GLOW_HOVER}`}
        >
          <Download size={15} />
          <span>{pdfBusy ? 'Generating...' : 'Download PDF'}</span>
        </motion.button>
      </div>

      <motion.div variants={entranceItem} className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium text-[#5C5B57]">
          <ShieldEllipsis size={13} className="text-[#880826]" />
          {demoMode
            ? 'Portfolio preview · Sample agreement metrics loaded'
            : 'Portfolio up to date · Ready for executive review'}
        </p>
        {pdfError && (
          <span role="alert" className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#8B001C]">
            {pdfError}
          </span>
        )}
      </motion.div>

      {/* 4 Summary Cards */}
      <motion.div variants={entranceItem} className="grid grid-cols-1 gap-5 sm:gap-6 sm:grid-cols-2 xl:grid-cols-4">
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
          Building charts...
        </div>
      ) : loadError ? (
        <div className="mt-8 flex min-h-[280px] flex-col items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 text-center">
          <AlertCircle size={22} className="text-[#8B001C]" />
          <p className="mt-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold">{loadError}</p>
          <button
            type="button"
            onClick={loadData}
            className="mt-4 rounded-full bg-[#8B001C] px-5 py-2 text-xs font-semibold text-white"
          >
            Retry
          </button>
        </div>
      ) : (
        <motion.div
          variants={entranceItem}
          className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-2"
        >
          <section className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-[0_8px_28px_-16px_rgba(0,0,0,0.08)]">
            <div className="flex items-center gap-2">
              <BarChart3 size={16} className="text-[#8B001C]" />
              <h2 className="font-['Instrument_Serif',serif] text-2xl font-normal text-[#0A0A0A]">
                By status
              </h2>
            </div>
            <HorizontalBarChart
              items={analytics.statusItems}
              maxValue={Math.max(...analytics.statusItems.map((i) => i.value), 1)}
              reduced={prefersReducedMotion}
            />
          </section>

          <section className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-[0_8px_28px_-16px_rgba(0,0,0,0.08)]">
            <h2 className="font-['Instrument_Serif',serif] text-2xl font-normal text-[#0A0A0A]">
              By contract type
            </h2>
            <TypeDonutChart items={analytics.typeItems} />
          </section>

          <section className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-[0_8px_28px_-16px_rgba(0,0,0,0.08)]">
            <h2 className="font-['Instrument_Serif',serif] text-2xl font-normal text-[#0A0A0A]">
              Clause risk distribution
            </h2>
            <HorizontalBarChart
              items={analytics.riskItems}
              maxValue={Math.max(...analytics.riskItems.map((i) => i.value), 1)}
              reduced={prefersReducedMotion}
            />
          </section>

          <section className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-[0_8px_28px_-16px_rgba(0,0,0,0.08)]">
            <h2 className="font-['Instrument_Serif',serif] text-2xl font-normal text-[#0A0A0A]">
              Expiry windows
            </h2>
            <HorizontalBarChart
              items={analytics.expiryItems}
              maxValue={Math.max(...analytics.expiryItems.map((i) => i.value), 1)}
              reduced={prefersReducedMotion}
            />
          </section>
        </motion.div>
      )}
    </motion.div>
  )
}
