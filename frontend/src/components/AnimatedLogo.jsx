import { motion, useReducedMotion } from 'framer-motion'
import { EASE_LUXURY } from '../lib/motion'
import { ClauseFlowMark } from './ClauseFlowLogo'

// Compact (~35% scaled-down) kinetic loader with orbital rings,
// unboxed intertwined crimson ribbon mark (~74px wide), and sleek wordmark.
export default function AnimatedLogo({ short = false }) {
  const prefersReducedMotion = useReducedMotion()
  const speed = short ? 0.55 : 1

  return (
    <div className="flex flex-col items-center select-none">
      {/* Compact Kinetic Emblem Wrapper */}
      <div className="relative flex h-24 w-24 items-center justify-center sm:h-[104px] sm:w-[104px]">
        {/* Ambient Crimson Pulse Aura */}
        <motion.div
          aria-hidden="true"
          initial={{ opacity: prefersReducedMotion ? 0.25 : 0, scale: 0.8 }}
          animate={
            prefersReducedMotion
              ? { opacity: 0.25, scale: 1 }
              : {
                  opacity: [0.18, 0.36, 0.18],
                  scale: [0.9, 1.08, 0.9],
                }
          }
          transition={{
            duration: 2.2,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
          className="pointer-events-none absolute inset-2 rounded-full bg-[#880826]/45 blur-xl"
        />

        {/* Primary Kinetic Orbital Arc */}
        <motion.svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          animate={prefersReducedMotion ? undefined : { rotate: 360 }}
          transition={{
            duration: 2.4,
            repeat: Infinity,
            ease: 'linear',
          }}
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <circle
            cx="50"
            cy="50"
            r="46"
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="1.25"
          />
          <circle
            cx="50"
            cy="50"
            r="46"
            fill="none"
            stroke="#B3102D"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeDasharray="68 225"
          />
        </motion.svg>

        {/* Secondary Counter-Rotating Inner Orbit */}
        <motion.svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          animate={prefersReducedMotion ? undefined : { rotate: -360 }}
          transition={{
            duration: 3.8,
            repeat: Infinity,
            ease: 'linear',
          }}
          className="pointer-events-none absolute inset-1.5 h-[calc(100%-0.75rem)] w-[calc(100%-0.75rem)]"
        >
          <circle
            cx="50"
            cy="50"
            r="46"
            fill="none"
            stroke="rgba(225,29,72,0.38)"
            strokeWidth="1.1"
            strokeLinecap="round"
            strokeDasharray="24 90 12 165"
          />
        </motion.svg>

        {/* Official Unboxed Intertwined Crimson Ribbon SVG (compact ~74px width) */}
        <motion.div
          initial={prefersReducedMotion ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.84 }}
          animate={
            prefersReducedMotion
              ? { opacity: 1, scale: 1 }
              : {
                  opacity: 1,
                  scale: [1, 1.04, 1],
                  y: [0, -1.5, 0],
                }
          }
          transition={{
            opacity: { duration: 0.45 * speed, ease: EASE_LUXURY },
            scale: { duration: 2.1, repeat: Infinity, ease: 'easeInOut' },
            y: { duration: 2.1, repeat: Infinity, ease: 'easeInOut' },
          }}
          className="relative z-10"
        >
          <ClauseFlowMark
            decorative
            className="h-auto w-[70px] drop-shadow-[0_6px_18px_rgba(179,16,45,0.45)] sm:w-[76px]"
          />
        </motion.div>
      </div>

      {/* Modest Wordmark directly below the ribbon emblem */}
      <motion.div
        initial={{ opacity: prefersReducedMotion ? 1 : 0, y: prefersReducedMotion ? 0 : 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{
          duration: 0.5 * speed,
          delay: prefersReducedMotion ? 0 : 0.18 * speed,
          ease: EASE_LUXURY,
        }}
        className="mt-3 flex items-baseline font-['Plus_Jakarta_Sans',sans-serif] text-[22px] leading-none font-bold tracking-[-0.03em] sm:text-[24px]"
      >
        <span className="text-[#E11D48] drop-shadow-[0_2px_10px_rgba(225,29,72,0.28)]">
          Clause
        </span>
        <span className="font-semibold text-white">Flow</span>
      </motion.div>

      <motion.span
        initial={{ opacity: prefersReducedMotion ? 1 : 0 }}
        animate={{ opacity: 0.5 }}
        transition={{
          duration: 0.55 * speed,
          delay: prefersReducedMotion ? 0 : 0.28 * speed,
          ease: EASE_LUXURY,
        }}
        className="mt-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-[8.5px] font-medium uppercase tracking-[0.22em] text-white/55 sm:text-[9px]"
      >
        AI CONTRACT INTELLIGENCE
      </motion.span>
    </div>
  )
}
