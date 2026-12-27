import { useEffect, useRef, useState } from 'react'
import { AlertCircle, FilePenLine, FileText, Loader2, ShieldAlert, Sparkles } from 'lucide-react'
import {
  getContractRedlines,
  getContractRiskAnalysis,
  getContractSummary,
} from '../../services/ai'

const AI_ACTIONS = [
  {
    key: 'SUMMARY',
    label: 'Summarize',
    icon: FileText,
    fetcher: getContractSummary,
  },
  {
    key: 'RISK_ANALYSIS',
    label: 'Risk Analysis',
    icon: ShieldAlert,
    fetcher: getContractRiskAnalysis,
  },
  {
    key: 'REDLINE_SUGGESTIONS',
    label: 'Redline Suggestions',
    icon: FilePenLine,
    fetcher: getContractRedlines,
  },
]

function renderInlineBold(text, isDark) {
  const parts = String(text).split(/(\*\*[^*]+\*\*)/g)
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong
          key={idx}
          className={`font-semibold ${isDark ? 'text-white' : 'text-[#0A0A0A]'}`}
        >
          {part.slice(2, -2)}
        </strong>
      )
    }
    return part
  })
}

function FormattedAiOutput({ text, isDark }) {
  const lines = String(text || '').split(/\r?\n/)

  return (
    <div className="space-y-2">
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim()
        if (!line) {
          return <div key={idx} className="h-1" />
        }

        const headingMatch = line.match(/^#{1,4}\s+(.+)$/)
        if (headingMatch) {
          return (
            <h4
              key={idx}
              className={`pt-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold uppercase tracking-[0.12em] ${
                isDark ? 'text-white' : 'text-[#8B001C]'
              }`}
            >
              {headingMatch[1].replace(/\*\*/g, '')}
            </h4>
          )
        }

        if (/^\*\*[^*]+\*\*:?$/.test(line)) {
          return (
            <h4
              key={idx}
              className={`pt-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold uppercase tracking-[0.12em] ${
                isDark ? 'text-white' : 'text-[#8B001C]'
              }`}
            >
              {line.replace(/^\*\*|\*\*:?$/g, '')}
            </h4>
          )
        }

        const bulletMatch = line.match(/^(?:[-*•]|\d+\.)\s+(.+)$/)
        if (bulletMatch) {
          return (
            <div key={idx} className="flex items-start gap-2.5 pl-1">
              <span
                className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${
                  isDark ? 'bg-[#C81D3D]' : 'bg-[#8B001C]'
                }`}
              />
              <p
                className={`font-['Plus_Jakarta_Sans',sans-serif] text-[13px] leading-relaxed ${
                  isDark ? 'text-white/80' : 'text-[#3F3F46]'
                }`}
              >
                {renderInlineBold(bulletMatch[1], isDark)}
              </p>
            </div>
          )
        }

        return (
          <p
            key={idx}
            className={`font-['Plus_Jakarta_Sans',sans-serif] text-[13px] leading-relaxed ${
              isDark ? 'text-white/80' : 'text-[#3F3F46]'
            }`}
          >
            {renderInlineBold(line, isDark)}
          </p>
        )
      })}
    </div>
  )
}

export default function AiAssistantPanel({ contractId, variant = 'light' }) {
  const isDark = variant === 'dark'
  const [activeFeature, setActiveFeature] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState('')
  const requestSeqRef = useRef(0)

  useEffect(() => {
    requestSeqRef.current += 1
    setActiveFeature(null)
    setLoading(false)
    setError('')
    setResult('')
  }, [contractId])

  const handleRunAction = async (action) => {
    const seq = ++requestSeqRef.current
    setActiveFeature(action.key)
    setLoading(true)
    setError('')
    setResult('')

    try {
      const data = await action.fetcher(contractId)
      if (requestSeqRef.current !== seq) return
      setResult(data?.result || 'No analysis text was returned.')
    } catch (err) {
      if (requestSeqRef.current !== seq) return
      setError(err?.message || 'Could not complete AI analysis. Please try again.')
    } finally {
      if (requestSeqRef.current === seq) {
        setLoading(false)
      }
    }
  }

  return (
    <div
      className={`mt-6 rounded-2xl border p-4 sm:p-5 ${
        isDark
          ? 'border-white/10 bg-[#141416]'
          : 'border-neutral-200 bg-neutral-50/90'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-lg ${
              isDark ? 'bg-[#8B001C]/25 text-[#F46B84]' : 'bg-[#8B001C]/10 text-[#8B001C]'
            }`}
          >
            <Sparkles size={14} strokeWidth={2} />
          </span>
          <h3
            className={`font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold uppercase tracking-[0.14em] ${
              isDark ? 'text-white/80' : 'text-[#0A0A0A]'
            }`}
          >
            AI Contract Assistant
          </h3>
        </div>
      </div>

      <div className="mt-3.5 flex flex-wrap gap-2">
        {AI_ACTIONS.map((action) => {
          const Icon = action.icon
          const isSelected = activeFeature === action.key
          return (
            <button
              key={action.key}
              type="button"
              disabled={loading}
              onClick={() => handleRunAction(action)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                isSelected
                  ? 'border-[#8B001C] bg-[#8B001C] text-white'
                  : isDark
                    ? 'border-white/15 bg-white/[0.04] text-white/85 hover:border-[#8B001C] hover:bg-[#8B001C]/20'
                    : 'border-neutral-200 bg-white text-[#141413] hover:border-[#8B001C] hover:text-[#8B001C]'
              }`}
            >
              <Icon size={13} strokeWidth={2} />
              <span>{action.label}</span>
            </button>
          )
        })}
      </div>

      {loading && (
        <div
          role="status"
          aria-live="polite"
          className={`mt-4 flex items-center gap-2.5 rounded-xl border px-3.5 py-3 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium ${
            isDark
              ? 'border-white/10 bg-white/[0.03] text-white/75'
              : 'border-neutral-200 bg-white text-[#5C5B57]'
          }`}
        >
          <Loader2 size={15} className="shrink-0 animate-spin text-[#8B001C]" />
          <span>Analyzing contract with AI... This usually takes 3–6 seconds.</span>
        </div>
      )}

      {error && !loading && (
        <div
          role="alert"
          className={`mt-4 flex items-start gap-2.5 rounded-xl border px-3.5 py-3 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium ${
            isDark
              ? 'border-[#C81D3D]/40 bg-[#8B001C]/20 text-rose-200'
              : 'border-[#8B001C]/30 bg-[#8B001C]/10 text-[#8B001C]'
          }`}
        >
          <AlertCircle size={15} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {result && !loading && (
        <div
          className={`mt-4 max-h-80 overflow-y-auto rounded-xl border p-4 ${
            isDark
              ? 'border-white/10 bg-[#0D0D0F]'
              : 'border-neutral-200 bg-white'
          }`}
        >
          <FormattedAiOutput text={result} isDark={isDark} />
        </div>
      )}
    </div>
  )
}
