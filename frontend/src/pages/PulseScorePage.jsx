import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import {
  AlertCircle,
  Check,
  ChevronDown,
  Copy,
  Download,
  FileCheck2,
  FilePenLine,
  Lock,
  ShieldCheck,
  ShieldEllipsis,
  Sparkles,
  TrendingDown,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { isDemoSession } from '../services/auth'
import { getContracts } from '../services/contracts'
import { getClauses } from '../services/clauses'
import { getTailoredDocument, tailorContractDocument } from '../services/ai'
import { computeOverallRiskScore } from '../utils/clauseRiskAnalyzer'
import { formatDate } from '../utils/formatDate'
import { LUXURY_SPRING } from '../lib/motion'
import {
  CountUpNumber,
  MAROON_GLOW_HOVER,
  getButtonMotion,
  getCardFloatProps,
  getCardTiltProps,
  getEntranceVariants,
  workspaceStagger,
} from '../lib/workspaceMotion'

function decisionsKey(contractId) {
  return `clauseflow_tailoring_decisions:${contractId}`
}

function readStoredDecisions(contractId) {
  if (!contractId) return {}
  try {
    const raw = localStorage.getItem(decisionsKey(contractId))
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function writeStoredDecisions(contractId, map) {
  if (!contractId) return
  try {
    localStorage.setItem(decisionsKey(contractId), JSON.stringify(map))
  } catch {
    // Ignore storage quota errors
  }
}

function buildDemoTailoredDoc(contract, clauses = []) {
  const sections = clauses.map((c) => {
    const isLow = c.risk === 'Low'
    if (isLow) {
      return {
        id: c.id,
        section: c.section || 'Section',
        title: c.title || 'Clause',
        originalRisk: 'Low',
        originalText: c.text,
        revisedText: c.text,
        changeSummary: 'Preserved verbatim (low risk).',
        talkingPoint: 'Aligned with standard commercial norms; no redline required.',
        status: 'UNCHANGED',
      }
    }
    return {
      id: c.id,
      section: c.section || 'Section',
      title: c.title || 'Clause',
      originalRisk: c.risk || 'Medium',
      originalText: c.text,
      revisedText: `${c.text} Liability under this section is capped at twelve (12) months' fees paid, with thirty (30) days' written cure notice and mutual indemnification excluding counterparty negligence.`,
      changeSummary: `Rebalanced ${c.title || 'clause'} for capped exposure and mutual notice.`,
      talkingPoint: c.reason || 'Brings terms in line with standard enterprise procurement playbooks.',
      status: 'TAILORED',
    }
  })

  const originalRiskScore = computeOverallRiskScore(clauses)
  const tailoredRiskScore = sections.length > 0 ? 15 : 0
  return {
    contractId: contract?.id || '',
    contractTitle: contract?.name || contract?.title || 'Agreement',
    counterparty: contract?.counterparty || contract?.clientName || 'Counterparty',
    dealValue: contract?.dealValue ?? null,
    effectiveDate: contract?.effectiveDate || '',
    originalRiskScore,
    tailoredRiskScore,
    tailoredCount: sections.filter((s) => s.status === 'TAILORED').length,
    unchangedCount: sections.filter((s) => s.status === 'UNCHANGED').length,
    analysisSource: 'DEMO',
    sections,
  }
}

function getSeverityBadge(risk) {
  if (risk === 'High') return 'border-[#880826]/40 bg-[#880826]/12 text-[#880826]'
  if (risk === 'Medium') return 'border-amber-200 bg-amber-50 text-amber-800'
  return 'border-emerald-200 bg-emerald-50 text-emerald-800'
}

export default function PulseScorePage() {
  const prefersReducedMotion = useReducedMotion()
  const { user } = useAuth()
  const demoMode = isDemoSession()
  const canTailor = ['ADMIN', 'LEGAL'].includes(String(user?.role || '').trim().toUpperCase())

  const [contracts, setContracts] = useState([])
  const [activeId, setActiveId] = useState('')
  const [doc, setDoc] = useState(null)
  const [decisions, setDecisions] = useState({}) // { [sectionId]: 'accepted' | 'original' }
  const [viewMode, setViewMode] = useState('diff') // 'diff' | 'clean'
  const [loading, setLoading] = useState(true)
  const [tailoring, setTailoring] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [copiedClean, setCopiedClean] = useState(false)
  const requestSeqRef = useRef(0)

  const loadContracts = useCallback(() => {
    setLoading(true)
    setLoadError('')
    return getContracts()
      .then((list) => {
        const safe = Array.isArray(list) ? list : []
        setContracts(safe)
        setActiveId((prev) =>
          prev && safe.some((c) => String(c.id) === String(prev)) ? prev : safe[0]?.id || ''
        )
        if (safe.length === 0) setLoading(false)
      })
      .catch((err) => {
        setLoadError(err?.message || 'Could not load contracts.')
        setLoading(false)
      })
  }, [])

  useEffect(() => {
    loadContracts()
  }, [loadContracts])

  const activeContract = useMemo(
    () => contracts.find((c) => String(c.id) === String(activeId)) || null,
    [contracts, activeId]
  )

  const applyDoc = useCallback((contractId, data) => {
    setDoc(data)
    const stored = readStoredDecisions(contractId)
    const initial = {}
    for (const s of data?.sections || []) {
      if (s.status === 'TAILORED') {
        initial[s.id] = stored[s.id] === 'original' ? 'original' : 'accepted'
      }
    }
    setDecisions(initial)
  }, [])

  useEffect(() => {
    if (!activeId || !activeContract) return
    const seq = ++requestSeqRef.current
    setLoading(true)
    setLoadError('')
    setActionError('')

    const loader = demoMode
      ? getClauses(activeId).then((clauses) => buildDemoTailoredDoc(activeContract, clauses))
      : getTailoredDocument(activeId)

    loader
      .then((data) => {
        if (seq !== requestSeqRef.current) return
        applyDoc(activeId, data)
      })
      .catch((err) => {
        if (seq !== requestSeqRef.current) return
        setLoadError(err?.message || 'Could not load contract tailoring view.')
      })
      .finally(() => {
        if (seq === requestSeqRef.current) setLoading(false)
      })
  }, [activeId, activeContract, demoMode, applyDoc])

  const handleTailorWithAi = async () => {
    if (!activeId || !canTailor || tailoring) return
    setTailoring(true)
    setActionError('')
    try {
      if (demoMode) {
        const clauses = await getClauses(activeId)
        applyDoc(activeId, buildDemoTailoredDoc(activeContract, clauses))
      } else {
        const data = await tailorContractDocument(activeId, true)
        applyDoc(activeId, data)
      }
    } catch (err) {
      setActionError(err?.message || 'Could not tailor contract with AI.')
    } finally {
      setTailoring(false)
    }
  }

  const handleSectionDecision = (sectionId, choice) => {
    if (!canTailor) return
    setDecisions((prev) => {
      const next = { ...prev, [sectionId]: choice }
      writeStoredDecisions(activeId, next)
      return next
    })
  }

  const sections = useMemo(() => doc?.sections || [], [doc])

  const stats = useMemo(() => {
    let tailored = 0
    let unchanged = 0
    let high = 0
    let medium = 0
    let low = 0

    for (const s of sections) {
      const isTailored = s.status === 'TAILORED'
      const accepted = isTailored && (decisions[s.id] || 'accepted') === 'accepted'
      if (isTailored && accepted) {
        tailored += 1
        low += 1 // Mitigated clause drops to Low exposure
      } else {
        if (isTailored) tailored += 1
        else unchanged += 1
        if (s.originalRisk === 'High') high += 1
        else if (s.originalRisk === 'Medium') medium += 1
        else low += 1
      }
    }

    const total = sections.length
    const liveTailoredScore =
      total === 0
        ? 0
        : Math.max(0, Math.min(100, Math.round((high * 100 + medium * 50 + low * 15) / total)))

    const originalScore = doc?.originalRiskScore ?? 0
    const reductionPct =
      originalScore > 0
        ? Math.max(0, Math.round(((originalScore - liveTailoredScore) / originalScore) * 100))
        : 0

    return {
      tailoredCount: tailored,
      unchangedCount: unchanged,
      originalScore,
      liveTailoredScore,
      reductionPct,
    }
  }, [sections, decisions, doc])

  const mergedDocumentSections = useMemo(
    () =>
      sections.map((s) => {
        const useRevised =
          s.status === 'TAILORED' && (decisions[s.id] || 'accepted') === 'accepted'
        return {
          ...s,
          finalText: useRevised ? s.revisedText : s.originalText,
          wasTailored: useRevised,
        }
      }),
    [sections, decisions]
  )

  const handleCopyClean = async () => {
    const header = `${doc?.contractTitle || activeContract?.name || 'Agreement'}\nCounterparty: ${doc?.counterparty || activeContract?.counterparty || '—'}\n\n`
    const body = mergedDocumentSections
      .map((s, idx) => `${idx + 1}. ${s.section} — ${s.title}\n${s.finalText}`)
      .join('\n\n')
    try {
      await navigator.clipboard.writeText(header + body)
      setCopiedClean(true)
      setTimeout(() => setCopiedClean(false), 1800)
    } catch {
      setCopiedClean(false)
    }
  }

  const handleDownloadPdf = () => {
    window.print()
  }

  const entranceItem = getEntranceVariants(prefersReducedMotion)
  const buttonMotion = getButtonMotion(prefersReducedMotion)

  const formattedDealValue =
    activeContract?.value && activeContract.value !== '—'
      ? activeContract.value
      : doc?.dealValue != null
        ? `$${Number(doc.dealValue).toLocaleString('en-US')}`
        : 'Not specified'

  const summaryCards = [
    {
      label: 'Tailored clauses',
      value: stats.tailoredCount,
      subtitle: 'High & Medium clauses rewritten',
      icon: FilePenLine,
    },
    {
      label: 'Unchanged clauses',
      value: stats.unchangedCount,
      subtitle: 'Low-risk terms preserved',
      icon: ShieldCheck,
    },
    {
      label: 'Risk reduction',
      value: stats.reductionPct,
      suffix: '%',
      subtitle: `${stats.originalScore} → ${stats.liveTailoredScore} risk score`,
      icon: TrendingDown,
    },
  ]

  const badgeText = 'Agreement tailored · Balanced, negotiation-ready wording'

  return (
    <>
      <motion.div
        variants={workspaceStagger}
        initial="hidden"
        animate="show"
        className="no-print space-y-6 pb-12 sm:space-y-8 sm:pb-12"
      >
        {/* Header */}
        <div className="flex flex-col gap-5 mb-6 border-b border-black/10 pb-6 sm:mb-8 sm:pb-8 lg:flex-row lg:items-end lg:justify-between">
          <motion.div variants={entranceItem}>
            <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#880826]">
              Contract Pulse
            </p>
            <h1 className="mt-1 font-['Instrument_Serif',serif] text-[clamp(2.25rem,8vw,3rem)] leading-[1.06] font-normal tracking-[-0.02em] text-[#0A0A0A]">
              Contract Tailoring
            </h1>
            <p className="mt-1.5 max-w-2xl font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
              AI-powered agreement tailoring that rewrites risky clauses into a clean, negotiation-ready document.
            </p>
          </motion.div>

          <motion.div
            variants={entranceItem}
            className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center"
          >
            <div className="relative w-full sm:w-64">
              <label htmlFor="tailoring-contract" className="sr-only">
                Select contract
              </label>
              <select
                id="tailoring-contract"
                value={activeId}
                onChange={(e) => setActiveId(e.target.value)}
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
                className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-neutral-500"
              />
            </div>

            <motion.button
              type="button"
              disabled={!canTailor || loading || tailoring || !activeContract}
              onClick={handleTailorWithAi}
              {...(canTailor && !tailoring ? buttonMotion : {})}
              title={canTailor ? 'Rewrite high and medium risk clauses for safer negotiation' : 'Legal or Admin role required'}
              className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#880826] px-5 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white transition-colors hover:bg-[#0A0A0A] disabled:cursor-not-allowed disabled:opacity-45 ${MAROON_GLOW_HOVER}`}
            >
              <Sparkles size={15} className={tailoring ? 'animate-pulse' : ''} />
              <span>{tailoring ? 'Tailoring...' : 'Tailor with AI'}</span>
            </motion.button>

            <motion.button
              type="button"
              disabled={loading || sections.length === 0}
              onClick={handleDownloadPdf}
              {...(sections.length > 0 ? buttonMotion : {})}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-neutral-300 bg-white px-5 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A] transition-colors hover:border-[#880826] hover:text-[#880826] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Download size={15} />
              <span>Download PDF</span>
            </motion.button>
          </motion.div>
        </div>

        {/* Status Badge + RBAC Note */}
        <motion.div
          variants={entranceItem}
          className="mt-4 flex flex-wrap items-center justify-between gap-2"
        >
          <p className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium text-[#5C5B57]">
            {!demoMode && doc?.analysisSource === 'AI' ? (
              <Sparkles size={13} className="text-[#880826]" />
            ) : (
              <ShieldEllipsis size={13} className="text-[#880826]" />
            )}
            <span>{badgeText}</span>
          </p>

          <div className="flex flex-wrap items-center gap-3">
            {!canTailor && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium text-[#5C5B57]">
                <Lock size={11} className="text-[#880826]" />
                Read-only for Sales · Legal or Admin can run &amp; accept edits
              </span>
            )}
            {actionError && (
              <span role="alert" className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-[#880826]">
                {actionError}
              </span>
            )}
          </div>
        </motion.div>

        {/* 3 KPI Cards */}
        <motion.div
          variants={entranceItem}
          className="grid grid-cols-1 gap-5 sm:gap-6 sm:grid-cols-3"
        >
          {summaryCards.map(({ label, value, suffix = '', subtitle, icon: Icon }, idx) => (
            <motion.div key={label} {...getCardFloatProps(idx, prefersReducedMotion)}>
              <motion.div
                {...getCardTiltProps(idx, prefersReducedMotion)}
                className="rounded-2xl border border-neutral-200 bg-neutral-50/85 p-5 sm:p-6 shadow-[0_8px_28px_-14px_rgba(0,0,0,0.12)]"
              >
                <div className="flex items-start justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#880826] shadow-sm">
                    <Icon size={18} />
                  </span>
                  <span className="font-['Instrument_Serif',serif] text-4xl leading-none text-[#0A0A0A] tabular-nums">
                    {loading ? (
                      '—'
                    ) : (
                      <>
                        <CountUpNumber value={value} reduced={prefersReducedMotion} />
                        {suffix}
                      </>
                    )}
                  </span>
                </div>
                <p className="mt-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-[#0A0A0A]">
                  {label}
                </p>
                <p className="mt-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-[#5C5B57] tabular-nums">
                  {subtitle}
                </p>
              </motion.div>
            </motion.div>
          ))}
        </motion.div>

        {loading || tailoring ? (
          <div className="mt-8 flex min-h-[320px] items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
            {tailoring
              ? 'Tailoring agreement wording...'
              : 'Loading contract tailoring workspace...'}
          </div>
        ) : loadError ? (
          <div className="mt-8 flex min-h-[280px] flex-col items-center justify-center rounded-3xl border border-neutral-200 bg-neutral-50 text-center">
            <AlertCircle size={22} className="text-[#880826]" />
            <p className="mt-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold">{loadError}</p>
            <button
              type="button"
              onClick={loadContracts}
              className="mt-4 rounded-full bg-[#880826] px-5 py-2 text-xs font-semibold text-white"
            >
              Retry
            </button>
          </div>
        ) : (
          <motion.div
            variants={entranceItem}
            className="mt-8 grid grid-cols-1 gap-6 pb-4 xl:grid-cols-12 xl:items-start"
          >
            {/* Dark Left Card: Executive Summary & View Toggle */}
            <aside className="rounded-3xl border border-white/10 bg-[#0A0A0A] p-6 text-white shadow-[0_24px_60px_-20px_rgba(0,0,0,0.5)] sm:p-7 xl:col-span-4">
              <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.18em] text-[#FF8A9E]">
                Executive summary
              </p>
              <h2 className="mt-1.5 font-['Instrument_Serif',serif] text-3xl font-normal text-white">
                {doc?.contractTitle || activeContract?.name}
              </h2>

              <div className="mt-5 space-y-2.5 border-t border-white/10 pt-5 font-['Plus_Jakarta_Sans',sans-serif] text-xs">
                <div className="flex justify-between gap-3">
                  <span className="text-white/50">Counterparty</span>
                  <span className="text-right font-medium text-white">
                    {doc?.counterparty || activeContract?.counterparty}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-white/50">Deal value</span>
                  <span className="font-medium text-white tabular-nums">{formattedDealValue}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-white/50">Effective date</span>
                  <span className="font-medium text-white tabular-nums">
                    {formatDate(doc?.effectiveDate || activeContract?.effectiveDate)}
                  </span>
                </div>
              </div>

              {/* Original vs Tailored Risk Comparison */}
              <div className="mt-6 space-y-3 border-t border-white/10 pt-5">
                <div>
                  <div className="flex justify-between font-['Plus_Jakarta_Sans',sans-serif] text-xs">
                    <span className="text-white/60">Original risk</span>
                    <span className="font-semibold text-[#FF8A9E] tabular-nums">
                      {stats.originalScore} / 100
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-[#D61F45] transition-all duration-500"
                      style={{ width: `${Math.min(100, stats.originalScore)}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between font-['Plus_Jakarta_Sans',sans-serif] text-xs">
                    <span className="text-white/60">Tailored risk</span>
                    <span className="font-semibold text-emerald-300 tabular-nums">
                      {stats.liveTailoredScore} / 100
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-emerald-400 transition-all duration-500"
                      style={{ width: `${Math.min(100, stats.liveTailoredScore)}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Mode Toggle */}
              <div className="mt-6 border-t border-white/10 pt-5">
                <p className="mb-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.16em] text-white/50">
                  Document view
                </p>
                <div className="grid grid-cols-1 gap-2">
                  {[
                    { id: 'diff', label: 'Side-by-Side Diff' },
                    { id: 'clean', label: 'Final Clean Document' },
                  ].map((tab) => {
                    const active = viewMode === tab.id
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setViewMode(tab.id)}
                        className={`relative rounded-xl border px-4 py-2.5 text-left font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold transition-colors ${
                          active
                            ? 'border-[#880826] text-white'
                            : 'border-white/10 bg-white/[0.04] text-white/70 hover:border-white/25 hover:text-white'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="tailoring-view-pill"
                            transition={LUXURY_SPRING}
                            className="pointer-events-none absolute inset-0 rounded-xl bg-[#880826]"
                          />
                        )}
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </aside>

            {/* Right Main Panel */}
            <section className="xl:col-span-8">
              {sections.length === 0 ? (
                <div className="flex min-h-[280px] items-center justify-center rounded-3xl border border-neutral-200 bg-white p-6 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-[#5C5B57]">
                  No clauses found to tailor in this agreement.
                </div>
              ) : viewMode === 'diff' ? (
                <div className="space-y-4">
                  {sections.map((section) => {
                    const isTailored = section.status === 'TAILORED'
                    const choice = decisions[section.id] || 'accepted'
                    const isAccepted = isTailored && choice === 'accepted'
                    return (
                      <article
                        key={section.id}
                        className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-[0_8px_28px_-16px_rgba(0,0,0,0.08)] sm:p-6"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-200 pb-3.5">
                          <div>
                            <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#5C5B57]">
                              {section.section}
                            </p>
                            <h3 className="font-['Instrument_Serif',serif] text-2xl font-normal text-[#0A0A0A]">
                              {section.title}
                            </h3>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-full border px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold ${getSeverityBadge(
                                section.originalRisk
                              )}`}
                            >
                              {section.originalRisk} risk
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.08em] ${
                                !isTailored
                                  ? 'bg-neutral-100 text-neutral-600'
                                  : isAccepted
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {!isTailored
                                ? 'Unchanged'
                                : isAccepted
                                  ? 'Tailored · Accepted'
                                  : 'Kept original'}
                            </span>
                          </div>
                        </div>

                        {isTailored ? (
                          <>
                            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
                                <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-semibold uppercase tracking-[0.14em] text-[#5C5B57]">
                                  Original wording
                                </p>
                                <p className="mt-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs leading-relaxed text-[#3F3F46]">
                                  {section.originalText}
                                </p>
                              </div>

                              <div className="rounded-2xl border border-[#880826]/30 bg-[#880826]/[0.04] p-4">
                                <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-semibold uppercase tracking-[0.14em] text-[#880826]">
                                  AI tailored wording
                                </p>
                                <p className="mt-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs leading-relaxed text-[#0A0A0A]">
                                  {section.revisedText}
                                </p>
                              </div>
                            </div>

                            <div className="mt-4 space-y-1.5 rounded-2xl border border-neutral-200/80 bg-neutral-50/70 px-4 py-3 font-['Plus_Jakarta_Sans',sans-serif] text-xs">
                              <p className="font-semibold text-[#0A0A0A]">
                                Fix: <span className="font-normal text-[#27272A]">{section.changeSummary}</span>
                              </p>
                              <p className="font-semibold text-[#880826]">
                                Talking point:{' '}
                                <span className="font-normal text-[#5C5B57]">{section.talkingPoint}</span>
                              </p>
                            </div>

                            <div className="mt-4 flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={!canTailor}
                                onClick={() => handleSectionDecision(section.id, 'accepted')}
                                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                                  isAccepted
                                    ? 'bg-[#880826] text-white'
                                    : 'border border-neutral-200 bg-neutral-50 text-[#141413] hover:border-[#880826] hover:text-[#880826]'
                                }`}
                              >
                                <Check size={13} strokeWidth={2.2} />
                                Accept tailored
                              </button>
                              <button
                                type="button"
                                disabled={!canTailor}
                                onClick={() => handleSectionDecision(section.id, 'original')}
                                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                                  !isAccepted
                                    ? 'bg-[#0A0A0A] text-white'
                                    : 'border border-neutral-200 bg-neutral-50 text-[#141413] hover:border-[#0A0A0A]'
                                }`}
                              >
                                Keep original
                              </button>
                            </div>
                          </>
                        ) : (
                          <div className="mt-4 rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4">
                            <p className="font-['Plus_Jakarta_Sans',sans-serif] text-xs leading-relaxed text-[#27272A]">
                              {section.originalText}
                            </p>
                            <p className="mt-2 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] text-[#5C5B57]">
                              {section.changeSummary}
                            </p>
                          </div>
                        )}
                      </article>
                    )
                  })}
                </div>
              ) : (
                <div className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-[0_8px_28px_-16px_rgba(0,0,0,0.08)] sm:p-8">
                  <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 pb-4">
                    <div className="flex items-center gap-2">
                      <FileCheck2 size={17} className="text-[#880826]" />
                      <h2 className="font-['Instrument_Serif',serif] text-2xl font-normal text-[#0A0A0A]">
                        Final Clean Document
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyClean}
                      className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-[#141413] hover:border-[#880826] hover:text-[#880826]"
                    >
                      {copiedClean ? <Check size={13} /> : <Copy size={13} />}
                      <span>{copiedClean ? 'Copied' : 'Copy text'}</span>
                    </button>
                  </div>

                  <div className="space-y-6 font-['Plus_Jakarta_Sans',sans-serif] text-sm leading-relaxed text-[#141413]">
                    <div className="border-b border-neutral-200 pb-4">
                      <h3 className="font-['Instrument_Serif',serif] text-3xl text-[#0A0A0A]">
                        {doc?.contractTitle || activeContract?.name}
                      </h3>
                      <p className="mt-1 text-xs text-[#5C5B57]">
                        Between ClauseFlow Client &amp;{' '}
                        <strong className="text-[#0A0A0A]">
                          {doc?.counterparty || activeContract?.counterparty}
                        </strong>{' '}
                        · Effective {formatDate(doc?.effectiveDate || activeContract?.effectiveDate)} ·
                        Deal Value {formattedDealValue}
                      </p>
                    </div>

                    {mergedDocumentSections.map((s, idx) => (
                      <div key={`clean-${s.id}`} className="space-y-1.5">
                        <h4 className="text-xs font-bold uppercase tracking-[0.12em] text-[#880826]">
                          {idx + 1}. {s.section} — {s.title}
                        </h4>
                        <p className="text-sm leading-relaxed text-[#141413]">{s.finalText}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </motion.div>
        )}
      </motion.div>

      {/* Print-only Final Clean Document (used when clicking Download PDF from any view) */}
      {sections.length > 0 && (
        <div className="print-document-root hidden print:block">
          <div className="border-b-2 border-[#880826] pb-4 mb-6">
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#880826]">
              ClauseFlow · Tailored Agreement
            </p>
            <h1 className="mt-1 font-['Instrument_Serif',serif] text-3xl text-[#0A0A0A]">
              {doc?.contractTitle || activeContract?.name}
            </h1>
            <p className="mt-2 text-xs text-[#5C5B57]">
              Counterparty: {doc?.counterparty || activeContract?.counterparty} · Effective Date:{' '}
              {formatDate(doc?.effectiveDate || activeContract?.effectiveDate)} · Deal Value:{' '}
              {formattedDealValue}
            </p>
          </div>

          <div className="space-y-5">
            {mergedDocumentSections.map((s, idx) => (
              <div key={`print-${s.id}`} className="break-inside-avoid space-y-1">
                <h2 className="text-xs font-bold uppercase tracking-[0.1em] text-[#880826]">
                  {idx + 1}. {s.section} — {s.title}
                </h2>
                <p className="text-sm leading-relaxed text-[#141413]">{s.finalText}</p>
              </div>
            ))}
          </div>

          <div className="mt-10 grid grid-cols-2 gap-8 border-t border-neutral-300 pt-6 text-xs text-[#5C5B57]">
            <div>
              <p className="font-semibold text-[#0A0A0A]">Authorized Representative (Client)</p>
              <div className="mt-8 border-b border-neutral-400" />
              <p className="mt-1">Name &amp; Title / Date</p>
            </div>
            <div>
              <p className="font-semibold text-[#0A0A0A]">
                Authorized Signer ({doc?.counterparty || activeContract?.counterparty})
              </p>
              <div className="mt-8 border-b border-neutral-400" />
              <p className="mt-1">Name &amp; Title / Date</p>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
