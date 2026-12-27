import { useCallback, useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  Bell,
  Calendar,
  Check,
  ChevronDown,
  Copy,
  Link2,
  Send,
  ShieldCheck,
  ShieldEllipsis,
} from 'lucide-react'
import { isDemoSession } from '../services/auth'
import { getContracts } from '../services/contracts'
import {
  WEBHOOK_ENDPOINTS,
  WEBHOOK_EVENTS,
  buildSamplePayload,
  getEventPreviewStatus,
  getHookPointState,
  saveHookPointAddress,
  sendTestWebhookEvent,
  toggleHookPointEvent,
} from '../services/bridge'
import { formatDate } from '../utils/formatDate'
import { EASE_LUXURY, LUXURY_SPRING } from '../lib/motion'
import {
  MAROON_GLOW_HOVER,
  getButtonMotion,
  getEntranceVariants,
  workspaceStagger,
} from '../lib/workspaceMotion'

export default function HookPointPage() {
  const prefersReducedMotion = useReducedMotion()
  const demoMode = isDemoSession()

  const [contracts, setContracts] = useState([])
  const [enabledEvents, setEnabledEvents] = useState({})
  const [appAddress, setAppAddress] = useState('')
  const [savedNotice, setSavedNotice] = useState('')
  const [saveError, setSaveError] = useState('')
  const [savingAddress, setSavingAddress] = useState(false)
  const [sendingTest, setSendingTest] = useState(false)
  const [testResult, setTestResult] = useState(null)
  const [selectedEventId, setSelectedEventId] = useState(WEBHOOK_EVENTS[0].id)
  const [devOpen, setDevOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [loading, setLoading] = useState(true)

  const loadState = useCallback(() => {
    setLoading(true)
    return Promise.all([getHookPointState(), getContracts()])
      .then(([hp, list]) => {
        setEnabledEvents(hp.enabledEvents || {})
        setAppAddress(hp.appAddress || '')
        setContracts(Array.isArray(list) ? list : [])
      })
      .catch((err) => setSaveError(err?.message || 'Could not load webhook settings.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    loadState()
  }, [loadState])

  const handleToggle = async (eventId) => {
    setSaveError('')
    setSavedNotice('')
    try {
      const next = await toggleHookPointEvent(eventId)
      setEnabledEvents({ ...next.enabledEvents })
      setSavedNotice('Alert preferences updated.')
    } catch (err) {
      setSaveError(err?.message || 'Could not update webhook toggle.')
    }
  }

  const handleSaveAddress = async (event) => {
    event.preventDefault()
    setSavingAddress(true)
    setSavedNotice('')
    setSaveError('')
    try {
      const next = await saveHookPointAddress(appAddress)
      setAppAddress(next.appAddress)
      setSavedNotice('Destination address saved.')
    } catch (err) {
      setSaveError(err?.message || 'Could not save destination address.')
    } finally {
      setSavingAddress(false)
    }
  }

  const sampleContract = contracts[0] || null
  const selectedEvent = useMemo(
    () => WEBHOOK_EVENTS.find((ev) => ev.id === selectedEventId) || WEBHOOK_EVENTS[0],
    [selectedEventId]
  )
  const previewStatus = useMemo(
    () => getEventPreviewStatus(selectedEventId, sampleContract),
    [selectedEventId, sampleContract]
  )
  const payloadString = useMemo(
    () => JSON.stringify(buildSamplePayload(selectedEventId, sampleContract), null, 2),
    [selectedEventId, sampleContract]
  )

  const handleSendTest = async () => {
    setSendingTest(true)
    setTestResult(null)
    setSaveError('')
    try {
      const res = await sendTestWebhookEvent({
        eventType: selectedEventId,
        targetUrl: appAddress,
        contract: sampleContract,
      })
      setTestResult(res)
    } catch (err) {
      setTestResult({
        ok: false,
        message: err?.message || 'Could not send test webhook event.',
      })
    } finally {
      setSendingTest(false)
    }
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(payloadString)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      setCopied(false)
    }
  }

  const entranceItem = getEntranceVariants(prefersReducedMotion)
  const buttonMotion = getButtonMotion(prefersReducedMotion)

  return (
    <motion.div variants={workspaceStagger} initial="hidden" animate="show" className="space-y-6 pb-12 sm:space-y-8 sm:pb-12">
      {/* Header */}
      <div className="mb-6 border-b border-black/10 pb-6 sm:mb-8 sm:pb-8">
        <motion.div variants={entranceItem}>
          <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#880826]">
            Contract Bridge
          </p>
          <h1 className="mt-1 font-['Instrument_Serif',serif] text-[clamp(2.25rem,8vw,3rem)] leading-[1.06] font-normal tracking-[-0.02em] text-[#0A0A0A]">
            HookPoint
          </h1>
          <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
            Choose which updates are sent to your other business apps.
          </p>
        </motion.div>
      </div>

      <motion.div variants={entranceItem} className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium text-[#5C5B57]">
          <ShieldCheck size={13} className="text-[#880826]" />
          <span>Smart alerts · Keep your team notified automatically</span>
        </p>

        {saveError ? (
          <span role="alert" className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#880826]">
            {saveError}
          </span>
        ) : savedNotice ? (
          <span role="status" className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-emerald-700">
            {savedNotice}
          </span>
        ) : null}
      </motion.div>

      {loading ? (
        <div className="mt-8 flex min-h-[300px] items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
          Loading notifications...
        </div>
      ) : (
        <motion.div
          variants={entranceItem}
          className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start"
        >
          {/* Left: Automatic Notifications + App Address */}
          <div className="space-y-6 xl:col-span-6">
            <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-[0_8px_28px_-16px_rgba(0,0,0,0.08)] sm:p-6">
              <div className="flex items-center gap-2 border-b border-neutral-200 pb-4">
                <Bell size={16} className="text-[#880826]" />
                <h2 className="font-['Instrument_Serif',serif] text-2xl font-normal text-[#0A0A0A]">
                  Automatic notifications
                </h2>
              </div>

              <ul className="mt-4 space-y-2.5">
                {WEBHOOK_EVENTS.map((ev) => {
                  const enabled = Boolean(enabledEvents[ev.id])
                  const isSelected = selectedEventId === ev.id
                  return (
                    <li
                      key={ev.id}
                      className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 transition-colors ${
                        isSelected
                          ? 'border-[#880826] bg-[#880826]/[0.04]'
                          : 'border-neutral-200 bg-neutral-50/75 hover:border-neutral-300'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedEventId(ev.id)}
                        className="min-w-0 flex-1 text-left focus:outline-none"
                      >
                        <p className="font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
                          {ev.label}
                        </p>
                        <p className="mt-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57]">
                          {ev.description}
                        </p>
                      </button>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={enabled}
                        aria-label={`Toggle ${ev.label}`}
                        onClick={() => handleToggle(ev.id)}
                        className={`inline-flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors ${
                          enabled
                            ? 'border-[#880826] bg-[#880826]'
                            : 'border-neutral-300 bg-neutral-200'
                        }`}
                      >
                        <motion.span
                          layout={!prefersReducedMotion}
                          transition={LUXURY_SPRING}
                          className={`h-4 w-4 rounded-full bg-white shadow-sm ${
                            enabled ? 'ml-auto' : 'mr-auto'
                          }`}
                        />
                      </button>
                    </li>
                  )
                })}
              </ul>
            </section>

            {/* Your app's address */}
            <form
              onSubmit={handleSaveAddress}
              className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-[0_8px_28px_-16px_rgba(0,0,0,0.08)] sm:p-6"
            >
              <label
                htmlFor="hookpoint-app-address"
                className="flex items-center gap-2 font-['Instrument_Serif',serif] text-2xl font-normal text-[#0A0A0A]"
              >
                <Link2 size={16} className="text-[#880826]" />
                Your app’s address
              </label>
              <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57]">
                Enter the web address where your other app should receive updates.
              </p>

              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <input
                  id="hookpoint-app-address"
                  type="url"
                  value={appAddress}
                  onChange={(e) => {
                    setAppAddress(e.target.value)
                    if (savedNotice) setSavedNotice('')
                    if (saveError) setSaveError('')
                  }}
                  placeholder="https://your-app.com/updates"
                  className="flex-1 rounded-full border border-neutral-200 bg-neutral-50 px-4 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#141413] placeholder-neutral-400 outline-none focus:border-[#880826] focus:bg-white"
                />
                <motion.button
                  type="submit"
                  disabled={savingAddress}
                  {...buttonMotion}
                  className={`shrink-0 rounded-full bg-[#880826] px-6 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white hover:bg-[#0A0A0A] disabled:opacity-50 ${MAROON_GLOW_HOVER}`}
                >
                  {savingAddress ? 'Saving...' : 'Save'}
                </motion.button>
              </div>
            </form>
          </div>

          {/* Right: Solid Black Plain Preview + Endpoint Test + Collapsible Developer Details */}
          <aside className="rounded-3xl border border-white/10 bg-[#0A0A0A] p-6 text-white shadow-[0_24px_60px_-20px_rgba(0,0,0,0.5)] xl:col-span-6">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={selectedEvent.id}
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: EASE_LUXURY }}
              >
                <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[#FF8A9E]">
                  Notification preview
                </p>
                <h2 className="mt-1.5 font-['Instrument_Serif',serif] text-3xl font-normal text-white">
                  {selectedEvent.label}
                </h2>
                <p className="mt-3 rounded-2xl border border-white/10 bg-white/[0.04] p-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm leading-relaxed text-white/90">
                  {selectedEvent.previewSentence}
                </p>

                <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
                    <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-semibold uppercase tracking-[0.14em] text-white/45">
                      Company
                    </p>
                    <p className="mt-1 truncate font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-white">
                      {sampleContract?.counterparty || 'Northstar Logistics Ltd.'}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
                    <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-semibold uppercase tracking-[0.14em] text-white/45">
                      Status
                    </p>
                    <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-white">
                      {previewStatus}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
                    <p className="inline-flex items-center gap-1 font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-semibold uppercase tracking-[0.14em] text-white/45">
                      <Calendar size={10} />
                      Expiry date
                    </p>
                    <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-white tabular-nums">
                      {formatDate(sampleContract?.expiryDate || '2027-03-15')}
                    </p>
                  </div>
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Quick Endpoint URL & Send Test Event (outside Developer details) */}
            <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
              <label
                htmlFor="hookpoint-preview-url"
                className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.16em] text-white/60"
              >
                Destination URL
              </label>
              <div className="mt-2.5 flex flex-col gap-2.5 sm:flex-row">
                <input
                  id="hookpoint-preview-url"
                  type="url"
                  value={appAddress}
                  onChange={(e) => {
                    setAppAddress(e.target.value)
                    if (testResult) setTestResult(null)
                  }}
                  placeholder="https://your-app.com/notifications"
                  className="flex-1 rounded-full border border-white/15 bg-black/40 px-4 py-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white placeholder-white/40 outline-none focus:border-[#880826]"
                />
                <motion.button
                  type="button"
                  disabled={sendingTest || !appAddress.trim()}
                  onClick={handleSendTest}
                  {...(appAddress.trim() && !sendingTest ? buttonMotion : {})}
                  className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#880826] px-4 py-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-white transition-colors hover:bg-white hover:text-[#0A0A0A] disabled:cursor-not-allowed disabled:opacity-45 ${MAROON_GLOW_HOVER}`}
                >
                  <Send size={12} strokeWidth={2.1} />
                  <span>{sendingTest ? 'Sending...' : 'Send test event'}</span>
                </motion.button>
              </div>
              {testResult && (
                <p
                  role="status"
                  className={`mt-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs ${
                    testResult.ok ? 'text-emerald-300' : 'text-[#FF8A9E]'
                  }`}
                >
                  {testResult.message}
                </p>
              )}
            </div>

            {/* Collapsed Developer Details (closed by default) */}
            <div className="mt-6 border-t border-white/10 pt-5">
              <button
                type="button"
                aria-expanded={devOpen}
                onClick={() => setDevOpen((prev) => !prev)}
                className="flex w-full items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-white/80 transition-colors hover:border-white/25 hover:text-white"
              >
                <span>Developer details</span>
                <ChevronDown
                  size={15}
                  className={`transition-transform duration-200 ${devOpen ? 'rotate-180' : ''}`}
                />
              </button>

              <AnimatePresence initial={false}>
                {devOpen && (
                  <motion.div
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={{ duration: 0.2, ease: EASE_LUXURY }}
                    className="mt-4 space-y-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.14em] text-white/50">
                          Sample message
                        </p>
                        <motion.button
                          type="button"
                          onClick={handleCopy}
                          {...buttonMotion}
                          className={`inline-flex items-center gap-1.5 rounded-full bg-[#880826] px-3.5 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold text-white hover:bg-white hover:text-[#0A0A0A] ${MAROON_GLOW_HOVER}`}
                        >
                          {copied ? <Check size={12} /> : <Copy size={12} />}
                          <span>{copied ? 'Copied' : 'Copy message'}</span>
                        </motion.button>
                      </div>
                      <pre className="mt-2.5 overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.04] p-4 font-mono text-xs leading-relaxed text-emerald-200/90">
                        {payloadString}
                      </pre>
                    </div>

                    <div>
                      <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.14em] text-white/50">
                        Integration destinations
                      </p>
                      <ul className="mt-2 space-y-2">
                        {WEBHOOK_ENDPOINTS.map((ep) => (
                          <li
                            key={ep.id}
                            className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2"
                          >
                            <span className="rounded bg-[#880826] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                              {ep.method}
                            </span>
                            <span className="truncate font-mono text-[11px] text-white/75">
                              {ep.path}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </aside>
        </motion.div>
      )}
    </motion.div>
  )
}
