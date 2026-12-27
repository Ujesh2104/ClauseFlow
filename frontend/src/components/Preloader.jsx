import { useEffect } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import AnimatedLogo from './AnimatedLogo'
import { EASE_LUXURY } from '../lib/motion'

export default function Preloader({ onFinish }) {
  const prefersReducedMotion = useReducedMotion()

  useEffect(() => {
    document.body.style.overflow = 'hidden'
    const delay = prefersReducedMotion ? 550 : 2200
    const timer = setTimeout(() => {
      onFinish?.()
    }, delay)

    return () => {
      clearTimeout(timer)
      document.body.style.overflow = ''
    }
  }, [onFinish, prefersReducedMotion])

  return (
    <motion.div
      role="status"
      aria-label="Loading ClauseFlow"
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.48, ease: EASE_LUXURY }}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#0A0A0A]"
    >
      <motion.div
        initial={{ opacity: 1, scale: 1 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 1.07 }}
        transition={{ duration: 0.48, ease: EASE_LUXURY }}
        className="flex flex-col items-center"
      >
        <AnimatedLogo />

        {/* Compact crimson progress bar with kinetic sweep */}
        <div className="relative mt-5 h-[2px] w-32 overflow-hidden rounded-full bg-white/12 sm:w-36">
          <motion.div
            initial={{ scaleX: prefersReducedMotion ? 1 : 0 }}
            animate={{ scaleX: 1 }}
            transition={{
              duration: prefersReducedMotion ? 0 : 2.05,
              ease: EASE_LUXURY,
            }}
            className="h-full w-full origin-left rounded-full bg-gradient-to-r from-[#880826] via-[#B3102D] to-[#E11D48]"
          />
          {!prefersReducedMotion && (
            <motion.div
              aria-hidden="true"
              animate={{ x: ['-100%', '220%'] }}
              transition={{ duration: 1.15, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute inset-y-0 left-0 w-1/2 rounded-full bg-gradient-to-r from-transparent via-white/75 to-transparent"
            />
          )}
        </div>

        <p className="mt-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-medium tracking-[0.04em] text-white/45">
          Loading contract intelligence...
        </p>
      </motion.div>
    </motion.div>
  )
}
