import { useCallback, useEffect, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  ArrowLeftRight,
  Clock,
  RefreshCw,
  ShieldEllipsis,
} from 'lucide-react'
import { isDemoSession } from '../services/auth'
import {
  FIELD_MAPPINGS,
  getDealLinkState,
  simulateDealLinkSync,
  toggleDealLinkSystem,
} from '../services/bridge'
import { formatDateTime } from '../utils/formatDate'
import {
  MAROON_GLOW_HOVER,
  getButtonMotion,
  getCardFloatProps,
  getCardTiltProps,
  getEntranceVariants,
  workspaceStagger,
} from '../lib/workspaceMotion'

function formatTime(iso) {
  if (!iso) return 'Never'
  return formatDateTime(iso)
}

export default function DealLinkPage() {
  const prefersReducedMotion = useReducedMotion()
  const demoMode = isDemoSession()

  const [state, setState] = useState({ systems: [], logs: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [syncingId, setSyncingId] = useState('')
  const [notice, setNotice] = useState('')

  const loadState = useCallback(() => {
    setLoading(true)
    setError('')
    return getDealLinkState()
      .then((data) => setState(data))
      .catch(() => setError('Could not load integration state.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    loadState()
  }, [loadState])

  const handleToggle = async (systemId) => {
    setError('')
    setNotice('')
    try {
      const next = await toggleDealLinkSystem(systemId)
      setState({ ...next })
      const updated = next.systems?.find((s) => s.id === systemId)
      if (updated) {
        setNotice(`${updated.name} ${updated.connected ? 'connected' : 'paused'}.`)
      }
    } catch (err) {
      setError(err?.message || 'Could not update integration status.')
    }
  }

  const handleSync = async (systemId) => {
    setSyncingId(systemId)
    setNotice('')
    setError('')
    try {
      const next = await simulateDealLinkSync(systemId)
      setState({ ...next })
      const syncedSys = next.systems?.find((s) => s.id === systemId)
      setNotice(`${syncedSys?.name || 'Integration'} synced with your agreements.`)
    } catch (err) {
      setError(err?.message || 'Sync failed.')
    } finally {
      setSyncingId('')
    }
  }

  const entranceItem = getEntranceVariants(prefersReducedMotion)
  const buttonMotion = getButtonMotion(prefersReducedMotion)

  return (
    <motion.div variants={workspaceStagger} initial="hidden" animate="show" className="space-y-6 pb-10 sm:space-y-8 sm:pb-12">
      {/* Header */}
      <div className="flex flex-col gap-4 mb-6 border-b border-black/10 pb-6 sm:mb-8 sm:pb-8 md:flex-row md:items-end md:justify-between">
        <motion.div variants={entranceItem}>
          <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8B001C]">
            Contract Bridge
          </p>
          <h1 className="mt-1 font-['Instrument_Serif',serif] text-[clamp(2.25rem,8vw,3rem)] leading-[1.06] font-normal tracking-[-0.02em] text-[#0A0A0A]">
            DealLink
          </h1>
          <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
            Keep CRM & ERP fields aligned across your contract records.
          </p>
        </motion.div>

        {notice && (
          <span className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-emerald-700">
            {notice}
          </span>
        )}
      </div>

      <motion.p
        variants={entranceItem}
        className="mt-4 inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium text-[#5C5B57]"
      >
        <ShieldEllipsis size={13} className="text-[#880826]" />
        Connected workspaces · Your deal data stays in sync
      </motion.p>

      {loading ? (
        <div className="mt-8 flex min-h-[320px] items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
          Loading integrations...
        </div>
      ) : error ? (
        <div className="mt-8 flex min-h-[280px] flex-col items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 text-center">
          <AlertCircle size={22} className="text-[#8B001C]" />
          <p className="mt-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
            {error}
          </p>
          <motion.button
            type="button"
            onClick={loadState}
            {...buttonMotion}
            className={`mt-4 rounded-full bg-[#8B001C] px-5 py-2 text-xs font-semibold text-white ${MAROON_GLOW_HOVER}`}
          >
            Retry
          </motion.button>
        </div>
      ) : (
        <>
          {/* CRM / ERP Cards */}
          <motion.div
            variants={entranceItem}
            className="grid grid-cols-1 gap-5 sm:gap-6 sm:grid-cols-2 xl:grid-cols-4"
          >
            {state.systems.map((sys, idx) => (
              <motion.div key={sys.id} {...getCardFloatProps(idx, prefersReducedMotion)}>
                <motion.div
                  {...getCardTiltProps(idx, prefersReducedMotion)}
                  className="flex h-full flex-col justify-between rounded-2xl border border-neutral-200 bg-neutral-50/85 p-5 sm:p-6 shadow-[0_8px_28px_-14px_rgba(0,0,0,0.12)]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md bg-white px-2 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8B001C] shadow-sm">
                        {sys.category}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-semibold ${
                          sys.connected
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-neutral-200 text-neutral-600'
                        }`}
                      >
                        {sys.connected ? 'Connected' : 'Paused'}
                      </span>
                    </div>
                    <h2 className="mt-3 font-['Instrument_Serif',serif] text-2xl font-normal text-[#0A0A0A]">
                      {sys.name}
                    </h2>
                    <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] text-[#5C5B57]">
                      Last sync: {formatTime(sys.lastSync)}
                    </p>
                  </div>

                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggle(sys.id)}
                      className="flex-1 rounded-full border border-neutral-200 bg-white px-3 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-[#141413] hover:border-[#8B001C] hover:text-[#8B001C]"
                    >
                      {sys.connected ? 'Disconnect' : 'Connect'}
                    </button>
                    <motion.button
                      type="button"
                      disabled={!sys.connected || syncingId === sys.id}
                      onClick={() => handleSync(sys.id)}
                      {...(sys.connected ? buttonMotion : {})}
                      className={`inline-flex items-center justify-center rounded-full bg-[#8B001C] px-3 py-1.5 text-white hover:bg-[#0A0A0A] disabled:opacity-40 ${
                        sys.connected ? MAROON_GLOW_HOVER : ''
                      }`}
                      aria-label={`Sync ${sys.name}`}
                    >
                      <RefreshCw
                        size={13}
                        className={syncingId === sys.id ? 'animate-spin' : ''}
                      />
                    </motion.button>
                  </div>
                </motion.div>
              </motion.div>
            ))}
          </motion.div>

          {/* Mapping Table + Sync Log */}
          <motion.div
            variants={entranceItem}
            className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start"
          >
            {/* Left: Field Mapping Table */}
            <section className="overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-[0_8px_28px_-16px_rgba(0,0,0,0.08)] xl:col-span-7">
              <div className="flex items-center gap-2 border-b border-neutral-200 px-5 py-4 sm:px-6">
                <ArrowLeftRight size={16} className="text-[#8B001C]" />
                <h2 className="font-['Instrument_Serif',serif] text-2xl font-normal text-[#0A0A0A]">
                  Field mapping
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-neutral-200 bg-neutral-50/70 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.14em] text-[#5C5B57]">
                      <th className="px-5 py-3.5 sm:px-6">ClauseFlow Field</th>
                      <th className="px-4 py-3.5">Target Field</th>
                      <th className="px-4 py-3.5">Direction</th>
                      <th className="px-5 py-3.5 sm:px-6">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100 font-['Plus_Jakarta_Sans',sans-serif] text-xs">
                    {FIELD_MAPPINGS.map((row) => (
                      <tr key={row.id} className="hover:bg-neutral-50/70">
                        <td className="px-5 py-3.5 font-mono text-[11px] font-medium text-[#0A0A0A] sm:px-6">
                          {row.source}
                        </td>
                        <td className="px-4 py-3.5 font-mono text-[11px] text-[#5C5B57]">
                          {row.target}
                        </td>
                        <td className="px-4 py-3.5 text-[#141413]">{row.direction}</td>
                        <td className="px-5 py-3.5 sm:px-6">
                          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-800">
                            {row.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Right: Sync Activity Log */}
            <aside className="rounded-3xl border border-white/10 bg-[#0A0A0A] p-6 text-white shadow-[0_24px_60px_-20px_rgba(0,0,0,0.5)] xl:col-span-5">
              <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[#FF8A9E]">
                Activity history
              </p>
              <h2 className="mt-1 font-['Instrument_Serif',serif] text-3xl font-normal text-white">
                Recent activity
              </h2>

              <ol className="mt-5 space-y-3 border-t border-white/10 pt-5">
                {state.logs.map((entry) => (
                  <li
                    key={entry.id}
                    className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-white">
                        {entry.system}
                      </span>
                      <span className="inline-flex items-center gap-1 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] text-white/45 tabular-nums">
                        <Clock size={11} />
                        {formatTime(entry.when)}
                      </span>
                    </div>
                    <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] text-white/65">
                      {entry.message}
                    </p>
                  </li>
                ))}
              </ol>
            </aside>
          </motion.div>
        </>
      )}
    </motion.div>
  )
}
