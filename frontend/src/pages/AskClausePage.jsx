import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  Bot,
  ChevronDown,
  MessageSquareText,
  Send,
  ShieldEllipsis,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { isDemoSession } from '../services/auth'
import { getContracts } from '../services/contracts'
import { getClauses } from '../services/clauses'
import { askContractQuestion as postAskClause } from '../services/ai'
import {
  answerContractQuestion as answerDemoQuestion,
  getSuggestedQuestions,
} from '../utils/askClause'
import { EASE_LUXURY } from '../lib/motion'
import {
  MAROON_GLOW_HOVER,
  getButtonMotion,
  getEntranceVariants,
  workspaceStagger,
} from '../lib/workspaceMotion'

const ASSISTANT_MARKDOWN_COMPONENTS = {
  h1: ({ node: _node, ...props }) => (
    <h1
      className="mt-3 mb-1.5 font-['Instrument_Serif',serif] text-xl font-normal text-[#0A0A0A] first:mt-0"
      {...props}
    />
  ),
  h2: ({ node: _node, ...props }) => (
    <h2
      className="mt-3 mb-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-bold text-[#880826] first:mt-0"
      {...props}
    />
  ),
  h3: ({ node: _node, ...props }) => (
    <h3
      className="mt-2.5 mb-1 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-bold uppercase tracking-[0.08em] text-[#880826] first:mt-0"
      {...props}
    />
  ),
  p: ({ node: _node, ...props }) => (
    <p className="my-1.5 leading-relaxed text-[#141413] first:mt-0 last:mb-0" {...props} />
  ),
  strong: ({ node: _node, ...props }) => (
    <strong className="font-semibold text-[#0A0A0A]" {...props} />
  ),
  em: ({ node: _node, ...props }) => <em className="italic text-[#27272A]" {...props} />,
  ul: ({ node: _node, ...props }) => (
    <ul className="my-1.5 list-disc space-y-1 pl-5 text-[#141413]" {...props} />
  ),
  ol: ({ node: _node, ...props }) => (
    <ol className="my-1.5 list-decimal space-y-1 pl-5 text-[#141413]" {...props} />
  ),
  li: ({ node: _node, ...props }) => <li className="leading-relaxed [&>p]:my-0" {...props} />,
  blockquote: ({ node: _node, ...props }) => (
    <blockquote
      className="my-2 border-l-2 border-[#880826] pl-3 text-xs italic text-[#5C5B57]"
      {...props}
    />
  ),
  table: ({ node: _node, ...props }) => (
    <div className="my-2.5 w-full overflow-x-auto rounded-xl border border-neutral-200 bg-white">
      <table className="w-full min-w-[360px] border-collapse text-left text-xs" {...props} />
    </div>
  ),
  thead: ({ node: _node, ...props }) => (
    <thead className="bg-[#880826]/[0.07] text-[#0A0A0A]" {...props} />
  ),
  th: ({ node: _node, ...props }) => (
    <th
      className="border-b border-neutral-200 px-3 py-2 font-semibold whitespace-nowrap text-[#880826]"
      {...props}
    />
  ),
  td: ({ node: _node, ...props }) => (
    <td className="border-b border-neutral-100 px-3 py-2 align-top text-[#27272A]" {...props} />
  ),
  pre: ({ node: _node, ...props }) => (
    <pre
      className="my-2 overflow-x-auto rounded-xl bg-[#0A0A0A] p-3 font-mono text-xs text-white/90"
      {...props}
    />
  ),
  code: ({ node: _node, ...props }) => (
    <code
      className="rounded bg-[#880826]/10 px-1.5 py-0.5 font-mono text-[12px] text-[#880826] [pre_&]:bg-transparent [pre_&]:p-0 [pre_&]:text-inherit"
      {...props}
    />
  ),
  a: ({ node: _node, ...props }) => (
    <a
      target="_blank"
      rel="noopener noreferrer"
      className="font-medium text-[#880826] underline decoration-[#880826]/40 underline-offset-2 hover:text-[#0A0A0A]"
      {...props}
    />
  ),
  hr: ({ node: _node, ...props }) => <hr className="my-3 border-neutral-200" {...props} />,
}

export default function AskClausePage() {
  const prefersReducedMotion = useReducedMotion()
  const scrollEndRef = useRef(null)
  const demoMode = isDemoSession()

  const [contracts, setContracts] = useState([])
  const [activeContractId, setActiveContractId] = useState('')
  const [clauses, setClauses] = useState([])
  const [chatByContract, setChatByContract] = useState({})
  const [sourceByContract, setSourceByContract] = useState({})
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [chatError, setChatError] = useState('')

  const loadContracts = useCallback(() => {
    setLoading(true)
    setLoadError('')
    return getContracts()
      .then((list) => {
        const safe = Array.isArray(list) ? list : []
        setContracts(safe)
        setActiveContractId((prev) =>
          prev && safe.some((c) => String(c.id) === String(prev)) ? prev : safe[0]?.id || ''
        )
        if (safe.length === 0) {
          setLoading(false)
        }
      })
      .catch((err) => {
        setLoadError(err?.message || 'Could not load contracts.')
        setLoading(false)
      })
  }, [])

  useEffect(() => {
    loadContracts()
  }, [loadContracts])

  useEffect(() => {
    if (!activeContractId) return
    let active = true
    setLoading(true)
    setChatError('')
    getClauses(activeContractId)
      .then((list) => {
        if (!active) return
        setClauses(Array.isArray(list) ? list : [])
      })
      .catch(() => {
        if (active) setClauses([])
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [activeContractId])

  const contractKey = String(activeContractId || '')
  const messages = useMemo(
    () => (contractKey ? chatByContract[contractKey] || [] : []),
    [chatByContract, contractKey]
  )
  const activeSource = contractKey ? sourceByContract[contractKey] || '' : ''

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, sending])

  const activeContract = useMemo(
    () => contracts.find((c) => String(c.id) === contractKey) || null,
    [contracts, contractKey]
  )

  const suggestions = useMemo(
    () => getSuggestedQuestions(activeContract, clauses),
    [activeContract, clauses]
  )

  const appendMessage = useCallback((targetKey, msg) => {
    setChatByContract((prev) => ({
      ...prev,
      [targetKey]: [...(prev[targetKey] || []), msg],
    }))
  }, [])

  const askQuestion = async (text) => {
    const clean = text.trim()
    if (!clean || !activeContract || sending) return

    const targetKey = String(activeContract.id)
    const history = (chatByContract[targetKey] || []).map((m) => ({
      role: m.role,
      content: m.text,
    }))

    setChatError('')
    setInput('')
    appendMessage(targetKey, {
      id: `u-${Date.now()}`,
      role: 'user',
      text: clean,
    })

    if (demoMode) {
      const result = answerDemoQuestion(clean, activeContract, clauses)
      appendMessage(targetKey, {
        id: `a-${Date.now() + 1}`,
        role: 'assistant',
        text: result.answer,
        citations: result.citation ? [result.citation] : [],
      })
      return
    }

    setSending(true)
    try {
      const data = await postAskClause(activeContract.id, clean, history)
      const source = data?.analysisSource || 'AI'
      setSourceByContract((prev) => ({ ...prev, [targetKey]: source }))
      appendMessage(targetKey, {
        id: `a-${Date.now() + 1}`,
        role: 'assistant',
        text: data?.reply || 'No response received.',
        citations: Array.isArray(data?.citations) ? data.citations : [],
        analysisSource: source,
      })
    } catch (err) {
      setChatError(err?.message || 'Could not reach AskClause right now.')
    } finally {
      setSending(false)
    }
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    askQuestion(input)
  }

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      askQuestion(input)
    }
  }

  const handleClearChat = () => {
    if (!contractKey || sending) return
    setChatByContract((prev) => {
      const next = { ...prev }
      delete next[contractKey]
      return next
    })
    setSourceByContract((prev) => {
      const next = { ...prev }
      delete next[contractKey]
      return next
    })
    setChatError('')
  }

  const entranceItem = getEntranceVariants(prefersReducedMotion)
  const buttonMotion = getButtonMotion(prefersReducedMotion)

  const badgeLabel = 'Contract Assistant · Ask anything about your agreement'

  return (
    <motion.div variants={workspaceStagger} initial="hidden" animate="show" className="space-y-6 pb-12 sm:space-y-8 sm:pb-12">
      {/* Header */}
      <div className="flex flex-col gap-5 mb-6 border-b border-black/10 pb-6 sm:mb-8 sm:pb-8 md:flex-row md:items-end md:justify-between">
        <motion.div variants={entranceItem}>
          <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#880826]">
            Contract Lens
          </p>
          <h1 className="mt-1 font-['Instrument_Serif',serif] text-[clamp(2.25rem,8vw,3rem)] leading-[1.06] font-normal tracking-[-0.02em] text-[#0A0A0A]">
            AskClause
          </h1>
          <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
            Have a conversation about your agreement with section-grounded AI answers.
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
            disabled={contracts.length === 0}
            className="w-full appearance-none rounded-full border border-neutral-200 bg-neutral-50 py-2.5 pr-9 pl-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-[#141413] outline-none focus:border-[#880826] focus:bg-white disabled:opacity-50"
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

      {/* Live Status Badge */}
      <motion.div variants={entranceItem} className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p
          className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium ${
            !demoMode && activeSource === 'STANDARD'
              ? 'border-amber-200 bg-amber-50 text-amber-800'
              : 'border-neutral-200 bg-neutral-50 text-[#5C5B57]'
          }`}
        >
          {demoMode || activeSource === 'STANDARD' ? (
            <ShieldEllipsis size={13} strokeWidth={2} className="text-[#880826]" />
          ) : (
            <Bot size={13} strokeWidth={2} className="text-[#880826]" />
          )}
          <span>{badgeLabel}</span>
        </p>

        {chatError && (
          <span role="alert" className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#880826]">
            {chatError}
          </span>
        )}
      </motion.div>

      {loading ? (
        <div className="mt-8 flex min-h-[360px] items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
          Preparing contract context...
        </div>
      ) : loadError ? (
        <div className="mt-8 flex min-h-[360px] flex-col items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 text-center">
          <AlertCircle size={22} className="text-[#880826]" />
          <p className="mt-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
            {loadError}
          </p>
          <motion.button
            type="button"
            onClick={loadContracts}
            {...buttonMotion}
            className={`mt-4 rounded-full bg-[#880826] px-5 py-2 text-xs font-semibold text-white ${MAROON_GLOW_HOVER}`}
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
                  disabled={sending}
                  onClick={() => askQuestion(q)}
                  {...(!sending ? buttonMotion : {})}
                  className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-left font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-white/85 transition-colors hover:border-[#880826] hover:bg-[#880826] hover:text-white disabled:opacity-50"
                >
                  {q}
                </motion.button>
              ))}
            </div>
          </aside>

          {/* Right: Chat Panel */}
          <section className="flex min-h-[480px] flex-col rounded-3xl border border-neutral-200 bg-white shadow-[0_8px_28px_-16px_rgba(0,0,0,0.08)] xl:col-span-8">
            <div className="flex items-center justify-between gap-3 border-b border-neutral-200 px-5 py-3.5 sm:px-6">
              <div className="min-w-0">
                <p className="truncate font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-[#0A0A0A]">
                  {activeContract?.name || 'Contract conversation'}
                </p>
                <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] text-[#5C5B57]">
                  {messages.length} {messages.length === 1 ? 'message' : 'messages'} in thread
                </p>
              </div>
              <motion.button
                type="button"
                disabled={messages.length === 0 || sending}
                onClick={handleClearChat}
                {...(messages.length > 0 && !sending ? buttonMotion : {})}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-[#141413] transition-colors hover:border-[#880826] hover:text-[#880826] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Trash2 size={12} strokeWidth={2} />
                <span>Clear chat</span>
              </motion.button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5 sm:p-6">
              {messages.length === 0 && !sending ? (
                <div className="flex h-full min-h-[300px] flex-col items-center justify-center text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#880826]/10 text-[#880826]">
                    <MessageSquareText size={20} strokeWidth={1.8} />
                  </span>
                  <p className="mt-4 font-['Instrument_Serif',serif] text-2xl text-[#0A0A0A]">
                    Ask anything about this agreement
                  </p>
                  <p className="mt-1 max-w-sm font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57]">
                    Say hello, ask follow-up questions, or request exact clause citations from {activeContract?.name}.
                  </p>
                </div>
              ) : (
                <>
                  {messages.map((msg) => (
                    <motion.div
                      key={msg.id}
                      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25, ease: EASE_LUXURY }}
                      className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[85%] min-w-0 rounded-2xl px-4 py-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm leading-relaxed ${
                          msg.role === 'user'
                            ? 'bg-[#880826] text-white'
                            : 'border border-neutral-200 bg-neutral-50 text-[#141413]'
                        }`}
                      >
                        {msg.role === 'user' ? (
                          <p className="whitespace-pre-line">{msg.text}</p>
                        ) : (
                          <div className="min-w-0">
                            <ReactMarkdown
                              remarkPlugins={[remarkGfm]}
                              components={ASSISTANT_MARKDOWN_COMPONENTS}
                            >
                              {msg.text}
                            </ReactMarkdown>
                          </div>
                        )}
                        {Array.isArray(msg.citations) && msg.citations.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {msg.citations.map((cit) => (
                              <span
                                key={cit}
                                className="inline-flex rounded-full bg-[#880826]/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#880826]"
                              >
                                Citation: {cit}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  ))}

                  {sending && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex justify-start"
                    >
                      <div className="inline-flex items-center gap-2 rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#5C5B57]">
                        <span className="h-2 w-2 animate-pulse rounded-full bg-[#880826]" />
                        <span>AskClause is thinking...</span>
                      </div>
                    </motion.div>
                  )}
                </>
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
                disabled={sending}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask about payment terms, liability cap, or say hi..."
                aria-label="Ask a question about this contract"
                className="flex-1 rounded-full border border-neutral-200 bg-neutral-50 px-4 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#141413] placeholder-neutral-400 outline-none focus:border-[#880826] focus:bg-white disabled:opacity-60"
              />
              <motion.button
                type="submit"
                disabled={!input.trim() || sending}
                {...(input.trim() && !sending ? buttonMotion : {})}
                className={`inline-flex shrink-0 items-center gap-2 rounded-full bg-[#880826] px-5 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white hover:bg-[#0A0A0A] disabled:opacity-45 ${MAROON_GLOW_HOVER}`}
              >
                <Send size={14} strokeWidth={2} />
                <span>{sending ? 'Sending...' : 'Ask'}</span>
              </motion.button>
            </form>
          </section>
        </motion.div>
      )}
    </motion.div>
  )
}
