import { motion, useReducedMotion } from 'framer-motion'
import AnimatedLogo from './AnimatedLogo'
import { EASE_LUXURY } from '../lib/motion'

export default function RouteLoader({ progressKey }) {
  const prefersReducedMotion = useReducedMotion()

  return (
    <motion.div
      role="status"
      aria-label="Loading page"
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25, ease: EASE_LUXURY }}
      className="fixed inset-0 z-[95] flex flex-col items-center justify-center bg-[#0A0A0A]"
    >
      <motion.div
        initial={{ opacity: 1, scale: 1 }}
        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 1.04 }}
        transition={{ duration: 0.25, ease: EASE_LUXURY }}
        className="flex flex-col items-center"
      >
        <AnimatedLogo short />

        {/* Thin maroon progress line filling 0 -> 100% */}
        <div className="mt-7 h-[2px] w-44 overflow-hidden rounded-full bg-white/12">
          <motion.div
            key={progressKey}
            initial={{ scaleX: prefersReducedMotion ? 1 : 0 }}
            animate={{ scaleX: 1 }}
            transition={{
              duration: prefersReducedMotion ? 0 : 0.85,
              ease: EASE_LUXURY,
            }}
            className="h-full w-full origin-left rounded-full bg-[#8B001C]"
          />
        </div>
      </motion.div>
    </motion.div>
  )
}
