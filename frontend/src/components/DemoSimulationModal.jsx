import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  RotateCcw,
  Scale,
  Shield,
  X,
} from 'lucide-react'
import { DEMO_ACCOUNTS } from '../services/auth'
import { EASE_LUXURY, LUXURY_SPRING } from '../lib/motion'

const ROLE_ICONS = {
  Admin: Shield,
  Legal: Scale,
  Sales: Briefcase,
}

export default function DemoSimulationModal({
  isOpen,
  onClose,
  onSelectAccount,
  onResetDemoData,
}) {
  const prefersReducedMotion = useReducedMotion()
  const [resetting, setResetting] = useState(false)
  const [resetMessage, setResetMessage] = useState('')

  useEffect(() => {
    if (!isOpen) return undefined
    setResetMessage('')
    const handleEsc = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [isOpen, onClose])

  const handleReset = async () => {
    setResetting(true)
    setResetMessage('')
    try {
      await onResetDemoData()
      setResetMessage('Demo data reset — all demo accounts and contracts restored.')
    } catch {
      setResetMessage('Could not reset demo data. Please try again.')
    } finally {
      setResetting(false)
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="demo-sim-title"
          className="fixed inset-0 z-[120] flex items-center justify-center p-4 sm:p-6"
        >
          {/* Blurred Dimmed Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: EASE_LUXURY }}
            onClick={onClose}
            className="absolute inset-0 bg-black/75 backdrop-blur-md"
          />

          {/* Modal Container */}
          <motion.div
            data-lenis-prevent
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.98 }}
            transition={prefersReducedMotion ? { duration: 0.18 } : LUXURY_SPRING}
            onClick={(event) => event.stopPropagation()}
            className="relative z-10 max-h-[calc(100dvh-2rem)] w-full max-w-4xl overflow-y-auto rounded-[28px] border border-white/15 bg-[#0E0E10]/95 p-6 text-white shadow-[0_36px_100px_-20px_rgba(0,0,0,0.9)] sm:p-8 md:p-10"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-5">
              <div>
                <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E04562]">
                  Demo Simulation
                </p>
                <h2
                  id="demo-sim-title"
                  className="mt-1.5 font-['Instrument_Serif',serif] text-[clamp(2rem,6vw,2.75rem)] leading-[1.06] font-normal tracking-[-0.02em] text-white"
                >
                  Choose a role to preview
                </h2>
                <p className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-white/60">
                  Clicking a card fills that role’s demo login so you can press Sign In.
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close demo simulation"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-white/75 transition-colors duration-200 hover:border-[#8B001C] hover:bg-[#8B001C] hover:text-white sm:h-9 sm:w-9"
              >
                <X size={17} strokeWidth={1.9} />
              </button>
            </div>

            {/* 3 Role Cards — Stacked on Phones, Staggered Rise In */}
            <div className="mt-6 grid grid-cols-1 gap-4 sm:gap-5 md:grid-cols-3">
              {DEMO_ACCOUNTS.map((account, idx) => {
                const Icon = ROLE_ICONS[account.role] || Shield
                return (
                  <motion.button
                    key={account.role}
                    type="button"
                    onClick={() => onSelectAccount(account)}
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 28 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0.2 }
                        : { ...LUXURY_SPRING, delay: 0.08 + idx * 0.09 }
                    }
                    whileHover={prefersReducedMotion ? undefined : { y: -4, scale: 1.015 }}
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.985 }}
                    className="group flex flex-col justify-between rounded-2xl border border-white/12 bg-[#161619] p-5 text-left transition-[background-color,border-color,box-shadow] duration-300 ease-out hover:border-[#8B001C] hover:bg-[#8B001C]/15 hover:shadow-[0_18px_40px_-14px_rgba(139,0,28,0.45)] sm:p-6"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-[#E04562] transition-colors duration-300 group-hover:border-[#8B001C] group-hover:bg-[#8B001C] group-hover:text-white">
                          <Icon size={18} strokeWidth={1.9} />
                        </span>
                        <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-semibold uppercase tracking-[0.14em] text-white/65">
                          Demo
                        </span>
                      </div>

                      <h3 className="mt-4 font-['Instrument_Serif',serif] text-3xl leading-tight font-normal text-white">
                        {account.role}
                      </h3>

                      <p className="mt-1 truncate font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-white/50">
                        {account.email}
                      </p>

                      {/* 2 concise lines: what the role can and cannot do */}
                      <div className="mt-4 space-y-2 border-t border-white/10 pt-4 font-['Plus_Jakarta_Sans',sans-serif] text-xs leading-relaxed">
                        <p className="text-white/85">
                          <span className="font-semibold text-emerald-300">Can:</span>{' '}
                          {account.canLine}
                        </p>
                        <p className="text-white/60">
                          <span className="font-semibold text-[#FF8A9E]">Cannot:</span>{' '}
                          {account.cannotLine}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 inline-flex items-center gap-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-white transition-colors group-hover:text-[#FF8A9E]">
                      <span>Prefill {account.role} login</span>
                      <ArrowRight
                        size={14}
                        strokeWidth={2}
                        className="transition-transform duration-200 group-hover:translate-x-1"
                      />
                    </div>
                  </motion.button>
                )
              })}
            </div>

            {/* Footer: Reset Demo Data */}
            <div className="mt-7 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-5 sm:flex-row sm:items-center">
              <div className="min-h-[20px]">
                {resetMessage ? (
                  <p
                    role="status"
                    className="inline-flex items-center gap-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-medium text-emerald-300"
                  >
                    <CheckCircle2 size={14} strokeWidth={2} />
                    <span>{resetMessage}</span>
                  </p>
                ) : (
                  <p className="font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/45">
                    Demo mode: your account is saved on this device only.
                  </p>
                )}
              </div>

              <button
                type="button"
                disabled={resetting}
                onClick={handleReset}
                className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/[0.04] px-4 py-2 font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold text-white/85 transition-colors duration-200 hover:border-[#8B001C] hover:bg-[#8B001C] hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RotateCcw size={14} strokeWidth={2} />
                <span>{resetting ? 'Resetting...' : 'Reset demo data'}</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  )
}
