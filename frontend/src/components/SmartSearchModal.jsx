import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, Search, Sparkles, X } from 'lucide-react'
import { EASE_LUXURY } from '../lib/motion'

const QUICK_FILTERS = [
  'High-Risk Clauses',
  'Pending Legal Review',
  'Expiring This Month',
  'Master Service Agreements',
]

export default function SmartSearchModal({ isOpen, onClose }) {
  const inputRef = useRef(null)
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (!isOpen) return

    const focusTimer = setTimeout(() => {
      inputRef.current?.focus()
    }, 60)

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose()
      }
    }

    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', handleKeyDown)

    return () => {
      clearTimeout(focusTimer)
      document.body.style.overflow = ''
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, onClose])

  const handleChipClick = (chip) => {
    setQuery(chip)
    inputRef.current?.focus()
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="smart-search-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Smart Contract Search"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: EASE_LUXURY }}
          onClick={onClose}
          className="fixed inset-0 z-[100] flex items-start justify-center bg-black/70 px-4 pt-[max(4rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-sm sm:pt-32"
        >
          <motion.div
            key="smart-search-panel"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.28, ease: EASE_LUXURY }}
            onClick={(event) => event.stopPropagation()}
            data-lenis-prevent
            className="max-h-[calc(100dvh-5.5rem)] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#242426] bg-[#141414] shadow-[0_28px_80px_rgba(0,0,0,0.65)]"
          >
            {/* Input Row */}
            <div className="flex items-center gap-3 border-b border-[#242426] px-4 py-3.5 sm:px-6 sm:py-4">
              <Search size={19} strokeWidth={1.8} className="shrink-0 text-maroonHover" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder='Try "vendor contracts expiring in 30 days over $50k"...'
                className="min-w-0 w-full bg-transparent font-sans text-base text-ink placeholder:text-inkMuted/65 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('')
                    inputRef.current?.focus()
                  }}
                  className="inline-flex min-h-[44px] shrink-0 items-center rounded-full px-3 py-1 text-xs font-medium text-inkMuted transition-colors hover:bg-surfaceElevated hover:text-ink sm:min-h-0"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close search modal"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#242426] bg-surfaceElevated text-inkMuted transition-colors hover:border-maroon hover:text-ink sm:h-8 sm:w-8"
              >
                <X size={15} strokeWidth={1.8} />
              </button>
            </div>

            {/* Quick-Filter Suggestions */}
            <div className="p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-display text-[11px] font-semibold uppercase tracking-[0.14em] text-inkMuted">
                  <Sparkles size={12} className="text-maroonHover" />
                  Quick Filters
                </span>
                <span className="hidden rounded-md border border-[#242426] bg-canvas px-2 py-0.5 text-[10px] font-medium text-inkMuted sm:inline">
                  ESC to close
                </span>
              </div>

              <div className="mt-3.5 flex flex-wrap gap-2">
                {QUICK_FILTERS.map((chip) => {
                  const isSelected = query === chip
                  return (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => handleChipClick(chip)}
                      className={`min-h-[44px] rounded-full border px-4 py-2 text-xs font-medium transition-all duration-200 sm:min-h-0 sm:px-3.5 sm:py-1.5 ${
                        isSelected
                          ? 'border-maroon bg-maroon text-white'
                          : 'border-[#242426] bg-surfaceElevated text-inkMuted hover:border-maroon/70 hover:text-ink'
                      }`}
                    >
                      {chip}
                    </button>
                  )
                })}
              </div>

              {/* Subtle Interactive Prompt Hint */}
              <div className="mt-5 flex items-center justify-between rounded-2xl border border-[#242426] bg-canvas/80 px-4 py-3 text-xs text-inkMuted">
                <span>
                  {query.trim() ? (
                    <>
                      Ready to query: <span className="font-medium text-ink">&ldquo;{query}&rdquo;</span>
                    </>
                  ) : (
                    'Natural-language search parses status, counterparty value, risk level, and renewal dates.'
                  )}
                </span>
                <ArrowRight size={14} className="ml-3 shrink-0 text-maroonHover" />
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
