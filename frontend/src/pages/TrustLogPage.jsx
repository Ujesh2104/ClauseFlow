import { useCallback, useEffect, useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  Clock,
  Download,
  FileSpreadsheet,
  History,
  ShieldEllipsis,
} from 'lucide-react'
import { getContracts } from '../services/contracts'
import { buildAuditCsv, getAuditLog } from '../services/auditLog'
import { generateClauseFlowPdf } from '../utils/pdfReport'
import { formatDateTime } from '../utils/formatDate'
import { LUXURY_SPRING } from '../lib/motion'
import {
  MAROON_GLOW_HOVER,
  getButtonMotion,
  getEntranceVariants,
  workspaceStagger,
} from '../lib/workspaceMotion'

const CATEGORIES = ['All', 'Status', 'Approval', 'Renewal', 'Role']

function formatTime(iso) {
  return formatDateTime(iso)
}

export default function TrustLogPage() {
  const prefersReducedMotion = useReducedMotion()

  const [entries, setEntries] = useState([])
  const [categoryFilter, setCategoryFilter] = useState('All')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [pdfBusy, setPdfBusy] = useState(false)
  const [pdfError, setPdfError] = useState('')

  const loadLog = useCallback(() => {
    setLoading(true)
    setLoadError('')
    return getContracts()
      .then((contracts) => getAuditLog(contracts))
      .then((list) => setEntries(Array.isArray(list) ? list : []))
      .catch(() => setLoadError('Could not load activity log.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    loadLog()
  }, [loadLog])

  const filtered = useMemo(() => {
    if (categoryFilter === 'All') return entries
    return entries.filter((e) => e.category === categoryFilter)
  }, [entries, categoryFilter])

  const handleExportCsv = () => {
    const csv = buildAuditCsv(filtered)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `clauseflow-trustlog-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  const handleDownloadPdf = async () => {
    setPdfBusy(true)
    setPdfError('')
    try {
      await generateClauseFlowPdf({
        title: `TrustLog Activity Report (${categoryFilter})`,
        subtitle: 'Local demo audit log showing filtered workspace activity.',
        filenameSlug: 'trustlog',
        summaryPairs: [
          { label: 'Active Filter', value: categoryFilter },
          { label: 'Entries Exported', value: String(filtered.length) },
        ],
        tables: [
          {
            heading: 'Activity Entries',
            head: [['When', 'Category', 'Actor', 'Target', 'Action']],
            body: filtered.map((e) => [
              formatTime(e.when),
              e.category,
              e.actor,
              e.target,
              e.action,
            ]),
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

  return (
    <motion.div variants={workspaceStagger} initial="hidden" animate="show" className="space-y-6 pb-10 sm:space-y-8 sm:pb-12">
      {/* Header */}
      <div className="flex flex-col gap-5 mb-6 border-b border-black/10 pb-6 sm:mb-8 sm:pb-8 md:flex-row md:items-end md:justify-between">
        <motion.div variants={entranceItem}>
          <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8B001C]">
            Contract Pulse
          </p>
          <h1 className="mt-1 font-['Instrument_Serif',serif] text-[clamp(2.25rem,8vw,3rem)] leading-[1.06] font-normal tracking-[-0.02em] text-[#0A0A0A]">
            TrustLog
          </h1>
          <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
            Local timeline of status changes, approvals, renewals, and role updates.
          </p>
        </motion.div>

        <motion.div variants={entranceItem} className="flex flex-wrap items-center gap-2.5">
          <motion.button
            type="button"
            disabled={loading || filtered.length === 0}
            onClick={handleExportCsv}
            {...buttonMotion}
            className={`inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-4 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-[#0A0A0A] hover:border-[#8B001C] hover:text-[#8B001C] disabled:opacity-45 ${MAROON_GLOW_HOVER}`}
          >
            <FileSpreadsheet size={14} />
            <span>Export CSV</span>
          </motion.button>

          <motion.button
            type="button"
            disabled={loading || pdfBusy || filtered.length === 0}
            onClick={handleDownloadPdf}
            {...(!pdfBusy ? buttonMotion : {})}
            className={`inline-flex items-center gap-2 rounded-full bg-[#8B001C] px-5 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-white hover:bg-[#0A0A0A] disabled:opacity-45 ${MAROON_GLOW_HOVER}`}
          >
            <Download size={14} />
            <span>{pdfBusy ? 'Generating...' : 'Download PDF'}</span>
          </motion.button>
        </motion.div>
      </div>

      <motion.div variants={entranceItem} className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium text-[#5C5B57]">
          <ShieldEllipsis size={13} className="text-[#8B001C]" />
          Demo mode · Local demo log stored in this browser (not an immutable backend ledger)
        </p>
        {pdfError && (
          <span role="alert" className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#8B001C]">
            {pdfError}
          </span>
        )}
      </motion.div>

      {/* Filter Pills */}
      <motion.div
        variants={entranceItem}
        role="tablist"
        aria-label="Filter audit events"
        className="mt-6 flex flex-wrap gap-2"
      >
        {CATEGORIES.map((cat) => {
          const isActive = categoryFilter === cat
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setCategoryFilter(cat)}
              className={`relative rounded-full px-4 py-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold transition-colors ${
                isActive ? 'text-white' : 'text-[#5C5B57] hover:bg-neutral-100 hover:text-[#0A0A0A]'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="trustlog-filter-pill"
                  transition={LUXURY_SPRING}
                  className="pointer-events-none absolute inset-0 rounded-full bg-[#8B001C]"
                />
              )}
              <span className="relative z-10">{cat}</span>
            </button>
          )
        })}
      </motion.div>

      {loading ? (
        <div className="mt-8 flex min-h-[280px] items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
          Loading activity timeline...
        </div>
      ) : loadError ? (
        <div className="mt-8 flex min-h-[280px] flex-col items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 text-center">
          <AlertCircle size={22} className="text-[#8B001C]" />
          <p className="mt-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold">{loadError}</p>
          <button
            type="button"
            onClick={loadLog}
            className="mt-4 rounded-full bg-[#8B001C] px-5 py-2 text-xs font-semibold text-white"
          >
            Retry
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-8 flex min-h-[260px] flex-col items-center justify-center rounded-3xl border border-dashed border-neutral-300 bg-neutral-50 text-center">
          <History size={22} className="text-neutral-400" />
          <p className="mt-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
            No events matching {categoryFilter}
          </p>
        </div>
      ) : (
        <motion.section
          variants={entranceItem}
          className="mt-6 rounded-3xl border border-white/10 bg-[#0A0A0A] p-6 text-white shadow-[0_24px_60px_-20px_rgba(0,0,0,0.5)] sm:p-8"
        >
          <ol className="space-y-3">
            {filtered.map((entry) => (
              <li
                key={entry.id}
                className="rounded-2xl border border-white/10 bg-white/[0.04] px-5 py-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="rounded-full bg-[#8B001C]/35 px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-semibold uppercase tracking-[0.12em] text-[#FF8A9E]">
                      {entry.category}
                    </span>
                    <span className="font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white">
                      {entry.action}
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] text-white/50 tabular-nums">
                    <Clock size={11} />
                    {formatTime(entry.when)}
                  </span>
                </div>
                <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/75">
                  <strong className="font-medium text-white">{entry.target}</strong> · By {entry.actor}
                </p>
                {entry.detail && (
                  <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/55">
                    {entry.detail}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </motion.section>
      )}
    </motion.div>
  )
}
