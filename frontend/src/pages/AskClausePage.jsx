import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  ChevronDown,
  MessageSquareText,
  Send,
  ShieldEllipsis,
  Sparkles,
} from 'lucide-react'
import { getContracts } from '../services/contracts'
import { getClauses } from '../services/clauses'
import { answerContractQuestion, getSuggestedQuestions } from '../utils/askClause'
import { EASE_LUXURY } from '../lib/motion'
import {
  MAROON_GLOW_HOVER,
  getButtonMotion,
  getEntranceVariants,
  workspaceStagger,
} from '../lib/workspaceMotion'

export default function AskClausePage() {
  const prefersReducedMotion = useReducedMotion()
  const scrollEndRef = useRef(null)

  const [contracts, setContracts] = useState([])
  const [activeContractId, setActiveContractId] = useState('')
  const [clauses, setClauses] = useState([])
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const loadContracts = useCallback(() => {
    setLoading(true)
    setLoadError('')
    return getContracts()
      .then((list) => {
        const safe = Array.isArray(list) ? list : []
        setContracts(safe)
        setActiveContractId((prev) =>
          prev && safe.some((c) => c.id === prev) ? prev : safe[0]?.id || ''
        )
      })
      .catch(() => setLoadError('Could not load contracts.'))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    loadContracts()
  }, [loadContracts])

  useEffect(() => {
    if (!activeContractId) return
    let active = true
    setLoading(true)
    getClauses(activeContractId)
      .then((list) => {
        if (!active) return
        setClauses(list)
        setMessages([])
      })
      .catch(() => {
        if (active) setLoadError('Could not load contract clauses.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [activeContractId])

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages])

  const activeContract = useMemo(
    () => contracts.find((c) => c.id === activeContractId) || null,
    [contracts, activeContractId]
  )

  const suggestions = useMemo(
    () => getSuggestedQuestions(activeContract, clauses),
    [activeContract, clauses]
  )

  const askQuestion = (text) => {
    const clean = text.trim()
    if (!clean || !activeContract) return
    const result = answerContractQuestion(clean, activeContract, clauses)
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: clean },
      {
        id: `a-${Date.now() + 1}`,
        role: 'assistant',
        text: result.answer,
        citation: result.citation,
        found: result.found,
      },
    ])
    setInput('')
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    askQuestion(input)
  }

  const entranceItem = getEntranceVariants(prefersReducedMotion)
  const buttonMotion = getButtonMotion(prefersReducedMotion)

  return (
    <motion.div variants={workspaceStagger} initial="hidden" animate="show" className="space-y-6 pb-10 sm:space-y-8 sm:pb-12">
      {/* Header */}
      <div className="flex flex-col gap-5 mb-6 border-b border-black/10 pb-6 sm:mb-8 sm:pb-8 md:flex-row md:items-end md:justify-between">
        <motion.div variants={entranceItem}>
          <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#8B001C]">
            Contract Lens
          </p>
          <h1 className="mt-1 font-['Instrument_Serif',serif] text-[clamp(2.25rem,8vw,3rem)] leading-[1.06] font-normal tracking-[-0.02em] text-[#0A0A0A]">
            AskClause
          </h1>
          <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
            Ask direct questions and get answers cited straight from the contract.
          </p>
        </motion.div>

        <motion.div variants={entranceItem} className="relative w-full sm:w-72">
          <label htmlFor="askclause-contract" className="sr-only">
            Select contract
          </label>
          <select
            id="askclause-contract"
            value={activeContractId}
            onChange={(e) => setActiveContractId(e.target.value)}
            className="w-full appearance-none rounded-full border border-neutral-200 bg-neutral-50 py-2.5 pr-9 pl-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-[#141413] outline-none focus:border-[#8B001C] focus:bg-white"
          >
            {contracts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.type})
              </option>
            ))}
          </select>
          <ChevronDown
            size={15}
            strokeWidth={2}
            className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-neutral-500"
          />
        </motion.div>
      </div>

      <motion.p
        variants={entranceItem}
        className="mt-4 inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium text-[#5C5B57]"
      >
        <ShieldEllipsis size={13} strokeWidth={2} className="text-[#8B001C]" />
        Demo mode · Local keyword lookup with citations (no API keys or live AI)
      </motion.p>

      {loading ? (
        <div className="mt-8 flex min-h-[360px] items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
          Preparing contract index...
        </div>
      ) : loadError ? (
        <div className="mt-8 flex min-h-[360px] flex-col items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 text-center">
          <AlertCircle size={22} className="text-[#8B001C]" />
          <p className="mt-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
            {loadError}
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
      ) : (
        <motion.div
          variants={entranceItem}
          className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-start"
        >
          {/* Left: Suggested Questions */}
          <aside className="rounded-3xl border border-white/10 bg-[#0A0A0A] p-6 text-white shadow-[0_24px_60px_-20px_rgba(0,0,0,0.5)] xl:col-span-4">
            <div className="flex items-center gap-2 text-[#FF8A9E]">
              <Sparkles size={14} strokeWidth={2} />
              <span className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.18em]">
                Suggested questions
              </span>
            </div>
            <h2 className="mt-2 font-['Instrument_Serif',serif] text-3xl font-normal text-white">
              {activeContract?.name}
            </h2>
            <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/55">
              Click any prompt to ask directly.
            </p>

            <div className="mt-5 flex flex-col gap-2.5">
              {suggestions.map((q) => (
                <motion.button
                  key={q}
                  type="button"
                  onClick={() => askQuestion(q)}
                  {...buttonMotion}
                  className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-left font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-white/85 transition-colors hover:border-[#8B001C] hover:bg-[#8B001C] hover:text-white"
                >
                  {q}
                </motion.button>
              ))}
            </div>
          </aside>

          {/* Right: Chat Panel */}
          <section className="flex min-h-[460px] flex-col rounded-3xl border border-neutral-200 bg-white shadow-[0_8px_28px_-16px_rgba(0,0,0,0.08)] xl:col-span-8">
            <div className="flex-1 space-y-4 overflow-y-auto p-5 sm:p-6">
              {messages.length === 0 ? (
                <div className="flex h-full min-h-[300px] flex-col items-center justify-center text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#8B001C]/10 text-[#8B001C]">
                    <MessageSquareText size={20} strokeWidth={1.8} />
                  </span>
                  <p className="mt-4 font-['Instrument_Serif',serif] text-2xl text-[#0A0A0A]">
                    Ask anything about this agreement
                  </p>
                  <p className="mt-1 max-w-sm font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57]">
                    Unmatched questions reply with “Not found in this contract.”
                  </p>
                </div>
              ) : (
                messages.map((msg) => (
                  <motion.div
                    key={msg.id}
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, ease: EASE_LUXURY }}
                    className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl px-4 py-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-[#8B001C] text-white'
                          : 'border border-neutral-200 bg-neutral-50 text-[#141413]'
                      }`}
                    >
                      <p>{msg.text}</p>
                      {msg.citation && (
                        <p className="mt-2 inline-flex rounded-full bg-[#8B001C]/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#8B001C]">
                          Citation: {msg.citation}
                        </p>
                      )}
                    </div>
                  </motion.div>
                ))
              )}
              <div ref={scrollEndRef} />
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-3 border-t border-neutral-200 p-4 sm:px-6"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about payment terms, liability cap, expiry..."
                aria-label="Ask a question about this contract"
                className="flex-1 rounded-full border border-neutral-200 bg-neutral-50 px-4 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#141413] placeholder-neutral-400 outline-none focus:border-[#8B001C] focus:bg-white"
              />
              <motion.button
                type="submit"
                disabled={!input.trim()}
                {...(input.trim() ? buttonMotion : {})}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full bg-[#8B001C] px-5 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white hover:bg-[#0A0A0A] disabled:opacity-45 ${MAROON_GLOW_HOVER}`}
              >
                <Send size={14} strokeWidth={2} />
                <span>Ask</span>
              </motion.button>
            </form>
          </section>
        </motion.div>
      )}
    </motion.div>
  )
}
