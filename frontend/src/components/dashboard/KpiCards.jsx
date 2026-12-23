import { motion } from 'framer-motion'
import { AlertTriangle, FileText, GitCompareArrows } from 'lucide-react'
import { EASE_LUXURY } from '../../lib/motion'

export default function KpiCards({ stats }) {
  const cards = [
    {
      label: 'Active Contracts',
      value: stats.activeContracts,
      hint: `${stats.signedCount} signed · ${stats.inReviewCount} in review`,
      icon: FileText,
    },
    {
      label: 'Pending Redlines',
      value: stats.pendingRedlines,
      hint: 'Open negotiation edits across drafts',
      icon: GitCompareArrows,
    },
    {
      label: 'High-Risk Clauses',
      value: stats.highRiskClauses,
      hint: 'Flagged for legal counsel review',
      icon: AlertTriangle,
      accent: true,
    },
  ]

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-5">
      {cards.map(({ label, value, hint, icon: Icon, accent }, idx) => (
        <motion.div
          key={label}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: idx * 0.06, ease: EASE_LUXURY }}
          className="rounded-2xl border border-white/10 bg-[#141416] p-5 sm:p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold uppercase tracking-[0.14em] text-white/55">
              {label}
            </p>
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                accent
                  ? 'border-[#8B001C]/50 bg-[#8B001C]/20 text-white'
                  : 'border-white/10 bg-white/[0.04] text-white/75'
              }`}
            >
              <Icon size={17} strokeWidth={1.8} />
            </span>
          </div>

          <p className="mt-4 font-['Instrument_Serif',serif] text-5xl leading-none font-normal tracking-[-0.02em] text-white">
            {value}
          </p>
          <p className="mt-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/45">
            {hint}
          </p>
        </motion.div>
      ))}
    </div>
  )
}
