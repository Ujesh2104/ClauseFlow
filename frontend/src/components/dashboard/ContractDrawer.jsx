import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertTriangle,
  Calendar,
  DollarSign,
  FileText,
  GitCompareArrows,
  User,
  X,
} from 'lucide-react'
import { StatusBadge, getRiskColor } from './ContractsTable'
import { EASE_LUXURY } from '../../lib/motion'
import AiAssistantPanel from './AiAssistantPanel'

export default function ContractDrawer({ contract, onClose }) {
  useEffect(() => {
    if (!contract) return
    const handleKey = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [contract, onClose])

  return (
    <AnimatePresence>
      {contract && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="drawer-contract-title"
          className="fixed inset-0 z-50 flex justify-end"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: EASE_LUXURY }}
            onClick={onClose}
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
          />

          {/* Slide-In Right Drawer */}
          <motion.aside
            data-lenis-prevent
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.34, ease: EASE_LUXURY }}
            className="relative z-10 flex h-full w-full max-w-lg flex-col overflow-y-auto border-l border-white/10 bg-[#0D0D0F] p-6 shadow-2xl sm:p-8"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={contract.status} />
                  <span className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium uppercase tracking-[0.14em] text-white/45">
                    {contract.type}
                  </span>
                </div>
                <h2
                  id="drawer-contract-title"
                  className="mt-3 font-['Instrument_Serif',serif] text-3xl leading-[1.1] font-normal tracking-[-0.015em] text-white"
                >
                  {contract.name}
                </h2>
                <p className="mt-1 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-white/60">
                  {contract.counterparty}
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close preview drawer"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white/65 transition-colors hover:border-[#8B001C] hover:bg-[#8B001C]/20 hover:text-white"
              >
                <X size={17} strokeWidth={1.9} />
              </button>
            </div>

            {/* Risk Score Bar */}
            <div className="mt-6 rounded-2xl border border-white/10 bg-[#141416] p-4">
              <div className="flex items-center justify-between">
                <span className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold uppercase tracking-[0.14em] text-white/55">
                  AI Risk Score
                </span>
                <span
                  className={`font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold tabular-nums ${getRiskColor(
                    contract.riskScore
                  )}`}
                >
                  {contract.riskScore} / 100
                </span>
              </div>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/10">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: Math.min(1, Math.max(0, contract.riskScore / 100)) }}
                  transition={{ duration: 0.5, ease: EASE_LUXURY }}
                  className={`h-full w-full origin-left rounded-full ${
                    contract.riskScore >= 70
                      ? 'bg-[#C81D3D]'
                      : contract.riskScore >= 40
                        ? 'bg-amber-400'
                        : 'bg-emerald-400'
                  }`}
                />
              </div>
            </div>

            {/* Metadata Grid */}
            <div className="mt-5 grid grid-cols-2 gap-3">
              {[
                { label: 'Contract Value', value: contract.value, icon: DollarSign },
                { label: 'Owner', value: contract.owner, icon: User },
                { label: 'Renewal Date', value: contract.renewalDate, icon: Calendar },
                { label: 'Last Updated', value: contract.lastUpdated, icon: FileText },
                { label: 'Pending Redlines', value: String(contract.pendingRedlines), icon: GitCompareArrows },
                { label: 'High-Risk Clauses', value: String(contract.highRiskClauses), icon: AlertTriangle },
              ].map(({ label, value, icon: Icon }) => (
                <div
                  key={label}
                  className="rounded-xl border border-white/[0.08] bg-[#141416] p-3.5"
                >
                  <p className="flex items-center gap-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-medium uppercase tracking-[0.12em] text-white/45">
                    <Icon size={12} strokeWidth={1.9} />
                    <span>{label}</span>
                  </p>
                  <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-white tabular-nums">
                    {value}
                  </p>
                </div>
              ))}
            </div>

            {/* Summary */}
            <div className="mt-6">
              <h3 className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold uppercase tracking-[0.14em] text-white/55">
                Executive Summary
              </h3>
              <p className="mt-2 font-['Plus_Jakarta_Sans',sans-serif] text-sm leading-relaxed text-white/75">
                {contract.summary}
              </p>
            </div>

            <AiAssistantPanel contractId={contract.id} variant="dark" />

            {/* Document Preview Placeholder */}
            <div className="mt-6 flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-[#141416]/60 px-6 py-12 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-white/45">
                <FileText size={20} strokeWidth={1.7} />
              </span>
              <p className="mt-4 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-white">
                Document preview coming soon
              </p>
              <p className="mt-1 max-w-xs font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/45">
                Inline PDF rendering and clause-level redline annotations will appear here in the next release.
              </p>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  )
}
