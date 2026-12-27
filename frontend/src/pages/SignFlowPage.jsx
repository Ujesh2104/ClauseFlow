import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Clock,
  PenTool,
  ShieldEllipsis,
  UserCheck,
} from 'lucide-react'
import { isDemoSession } from '../services/auth'
import { getContracts } from '../services/contracts'
import { getSigningEnvelope, simulateSignature } from '../services/bridge'
import { EASE_LUXURY } from '../lib/motion'
import { formatDateTime } from '../utils/formatDate'
import {
  MAROON_GLOW_HOVER,
  getButtonMotion,
  getEntranceVariants,
  workspaceStagger,
} from '../lib/workspaceMotion'

function formatTime(iso) {
  return formatDateTime(iso)
}

export default function SignFlowPage() {
  const prefersReducedMotion = useReducedMotion()
  const demoMode = isDemoSession()

  const [contracts, setContracts] = useState([])
  const [activeId, setActiveId] = useState('')
  const [envelope, setEnvelope] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  const loadContracts = useCallback(() => {
    setLoading(true)
    setError('')
    return getContracts()
      .then((list) => {
        const safe = Array.isArray(list) ? list : []
        setContracts(safe)
        setActiveId((prev) => (prev && safe.some((c) => c.id === prev) ? prev : safe[0]?.id || ''))
      })
      .catch(() => setError('Could not load contracts.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    loadContracts()
  }, [loadContracts])

  const activeContract = useMemo(
    () => contracts.find((c) => c.id === activeId) || null,
    [contracts, activeId]
  )

  useEffect(() => {
    if (!activeContract) return
    let mounted = true
    getSigningEnvelope(activeContract)
      .then((env) => {
        if (mounted) setEnvelope(env)
      })
      .catch(() => {
        if (mounted) setError('Could not load signing envelope.')
      })
    return () => {
      mounted = false
    }
  }, [activeContract])

  const canSimulate =
    activeContract?.status === 'Approved' &&
    envelope?.signers?.some((s) => s.status !== 'Signed')

  const handleSimulate = async () => {
    if (!activeContract || !canSimulate) return
    setBusy(true)
    setNotice('')
    setError('')
    try {
      const { envelope: nextEnv, executedContract } = await simulateSignature(activeContract)
      setEnvelope({ ...nextEnv })
      if (executedContract) {
        setContracts((prev) =>
          prev.map((c) => (c.id === executedContract.id ? executedContract : c))
        )
        setNotice(`${executedContract.name} is now Executed.`)
      } else {
        setNotice('Signature recorded for the next signer in order.')
      }
    } catch (err) {
      setError(err?.message || 'Could not simulate signature.')
    } finally {
      setBusy(false)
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
            Contract Bridge
          </p>
          <h1 className="mt-1 font-['Instrument_Serif',serif] text-[clamp(2.25rem,8vw,3rem)] leading-[1.06] font-normal tracking-[-0.02em] text-[#0A0A0A]">
            SignFlow
          </h1>
          <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
            Sequential e-signature routing and signing timeline.
          </p>
        </motion.div>

        <motion.div variants={entranceItem} className="relative w-full sm:w-72">
          <label htmlFor="signflow-contract" className="sr-only">
            Select contract
          </label>
          <select
            id="signflow-contract"
            value={activeId}
            onChange={(e) => {
              setActiveId(e.target.value)
              setNotice('')
            }}
            className="w-full appearance-none rounded-full border border-neutral-200 bg-neutral-50 py-2.5 pr-9 pl-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-[#141413] outline-none focus:border-[#8B001C] focus:bg-white"
          >
            {contracts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} · {c.status}
              </option>
            ))}
          </select>
          <ChevronDown
            size={15}
            className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-neutral-500"
          />
        </motion.div>
      </div>

      <motion.div variants={entranceItem} className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium text-[#5C5B57]">
          <ShieldEllipsis size={13} className="text-[#880826]" />
          Signature routing · Ready for seamless approvals
        </p>
        {notice && (
          <span className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-emerald-700">
            {notice}
          </span>
        )}
      </motion.div>

      {loading ? (
        <div className="mt-8 flex min-h-[320px] items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
          Loading signing envelope...
        </div>
      ) : error ? (
        <div className="mt-8 flex min-h-[320px] flex-col items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 text-center">
          <AlertCircle size={22} className="text-[#8B001C]" />
          <p className="mt-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
            {error}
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
      ) : !activeContract || !envelope ? (
        <div className="mt-8 flex min-h-[280px] items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
          No signing envelopes available.
        </div>
      ) : (
        <motion.div
          variants={entranceItem}
          className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start"
        >
          {/* Left: Signers & Order */}
          <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-[0_8px_28px_-16px_rgba(0,0,0,0.08)] sm:p-6 xl:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 pb-4">
              <div>
                <h2 className="font-['Instrument_Serif',serif] text-2xl font-normal text-[#0A0A0A]">
                  Signers & order
                </h2>
                <p className="mt-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57]">
                  Status: <strong className="text-[#0A0A0A]">{activeContract.status}</strong>
                </p>
              </div>

              <motion.button
                type="button"
                disabled={!canSimulate || busy}
                onClick={handleSimulate}
                {...(canSimulate && !busy ? buttonMotion : {})}
                className={`inline-flex items-center gap-2 rounded-full bg-[#8B001C] px-5 py-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-white hover:bg-[#0A0A0A] disabled:cursor-not-allowed disabled:opacity-45 ${
                  canSimulate ? MAROON_GLOW_HOVER : ''
                }`}
              >
                <PenTool size={13} strokeWidth={2} />
                <span>{busy ? 'Signing...' : 'Record signature'}</span>
              </motion.button>
            </div>

            {activeContract.status !== 'Approved' && activeContract.status !== 'Executed' && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2.5">
                <p className="font-['Plus_Jakarta_Sans',sans-serif] text-xs text-amber-800">
                  Approve this contract in FlowGate first to begin collecting signatures.
                </p>
                <Link
                  to="/features/flowgate"
                  className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#880826] px-3 py-1 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold text-white transition-colors hover:bg-[#0A0A0A]"
                >
                  <span>Go to FlowGate</span>
                  <ArrowRight size={11} strokeWidth={2.2} />
                </Link>
              </div>
            )}

            <div className="mt-4 space-y-3">
              {envelope.signers.map((signer) => {
                const isSigned = signer.status === 'Signed'
                return (
                  <motion.div
                    key={signer.id}
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, ease: EASE_LUXURY }}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 ${
                      isSigned
                        ? 'border-emerald-200 bg-emerald-50/50'
                        : 'border-neutral-200 bg-neutral-50/75'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-['Plus_Jakarta_Sans',sans-serif] text-xs font-bold ${
                          isSigned ? 'bg-emerald-600 text-white' : 'bg-[#8B001C] text-white'
                        }`}
                      >
                        {isSigned ? <CheckCircle2 size={16} /> : signer.order}
                      </span>
                      <div>
                        <p className="font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
                          {signer.name}
                        </p>
                        <p className="font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57]">
                          {signer.role}
                          {signer.email && signer.email !== signer.name ? ` · ${signer.email}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="text-right">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold ${
                          isSigned
                            ? 'bg-emerald-100 text-emerald-800'
                            : signer.status === 'Pending'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-neutral-200 text-neutral-600'
                        }`}
                      >
                        {signer.status}
                      </span>
                      {signer.signedAt && (
                        <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] text-[#5C5B57] tabular-nums">
                          {formatTime(signer.signedAt)}
                        </p>
                      )}
                    </div>
                  </motion.div>
                )
              })}
            </div>
          </section>

          {/* Right: Black Status Timeline */}
          <aside className="rounded-3xl border border-white/10 bg-[#0A0A0A] p-6 text-white shadow-[0_24px_60px_-20px_rgba(0,0,0,0.5)] xl:col-span-5">
            <div className="flex items-center gap-2 text-[#FF8A9E]">
              <UserCheck size={14} strokeWidth={2} />
              <span className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.18em]">
                Status timeline
              </span>
            </div>
            <h2 className="mt-1 font-['Instrument_Serif',serif] text-3xl font-normal text-white">
              {activeContract.name}
            </h2>

            <ol className="mt-5 space-y-3 border-t border-white/10 pt-5">
              {envelope.timeline.map((ev) => (
                <li
                  key={ev.id}
                  className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-white">
                      {ev.title}
                    </span>
                    <span className="inline-flex items-center gap-1 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] text-white/45 tabular-nums">
                      <Clock size={11} />
                      {formatTime(ev.when)}
                    </span>
                  </div>
                  <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] text-white/60">
                    {ev.detail}
                  </p>
                </li>
              ))}
            </ol>
          </aside>
        </motion.div>
      )}
    </motion.div>
  )
}
