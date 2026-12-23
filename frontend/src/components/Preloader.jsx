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

        {/* Thin maroon progress line filling 0 -> 100% */}
        <div className="mt-8 h-[2px] w-48 overflow-hidden rounded-full bg-white/12">
          <motion.div
            initial={{ scaleX: prefersReducedMotion ? 1 : 0 }}
            animate={{ scaleX: 1 }}
            transition={{
              duration: prefersReducedMotion ? 0 : 2.05,
              ease: EASE_LUXURY,
            }}
            className="h-full w-full origin-left rounded-full bg-[#8B001C]"
          />
        </div>
      </motion.div>
    </motion.div>
  )
}
