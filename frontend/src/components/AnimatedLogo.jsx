import { motion, useReducedMotion } from 'framer-motion'
import { EASE_LUXURY } from '../lib/motion'

// Continuous interlocking infinity loop path inspired by the ClauseFlow brandmark
const INFINITY_PATH =
  'M 54 24 C 31 24, 16 36, 16 50 C 16 64, 31 76, 54 76 C 72 76, 84 62, 90 50 C 96 38, 108 24, 126 24 C 149 24, 164 36, 164 50 C 164 64, 149 76, 126 76 C 108 76, 96 62, 90 50 C 84 38, 72 24, 54 24 Z'

const CLAUSE_LETTERS = 'Clause'.split('')
const FLOW_LETTERS = 'Flow'.split('')

export default function AnimatedLogo({ short = false }) {
  const prefersReducedMotion = useReducedMotion()

  const drawDuration = short ? 0.42 : 0.9
  const fillDelay = short ? 0.18 : 0.72
  const fillDuration = short ? 0.35 : 0.55

  return (
    <div className="relative flex flex-col items-center select-none">
      {/* Soft breathing maroon ambient glow behind the infinity mark */}
      <motion.div
        aria-hidden="true"
        animate={
          prefersReducedMotion
            ? { opacity: 0.28, scale: 1 }
            : { opacity: [0.22, 0.44, 0.22], scale: [0.92, 1.12, 0.92] }
        }
        transition={
          prefersReducedMotion
            ? { duration: 0 }
            : { duration: 3.2, repeat: Infinity, ease: 'easeInOut' }
        }
        className="pointer-events-none absolute -top-6 h-40 w-56 rounded-full bg-[#8B001C] blur-[68px]"
      />

      {/* Inline Infinity Ribbon Mark SVG (#8B001C -> #5E0012) */}
      <div className="relative z-10 w-[144px] sm:w-[164px]">
        <svg viewBox="0 0 180 100" fill="none" className="block h-auto w-full overflow-visible">
          <defs>
            <linearGradient id="cf-loader-ribbon" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#A30021" />
              <stop offset="52%" stopColor="#8B001C" />
              <stop offset="100%" stopColor="#5E0012" />
            </linearGradient>

            <linearGradient id="cf-loader-shadow" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(0,0,0,0)" />
              <stop offset="42%" stopColor="rgba(0,0,0,0.42)" />
              <stop offset="58%" stopColor="rgba(0,0,0,0.42)" />
              <stop offset="100%" stopColor="rgba(0,0,0,0)" />
            </linearGradient>

            <filter id="cf-streak-glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="2.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* 1. Crisp outline path that draws itself (pathLength 0 -> 1) */}
          <motion.path
            d={INFINITY_PATH}
            stroke="#A30021"
            strokeWidth="12.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={prefersReducedMotion ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 1 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{
              duration: prefersReducedMotion ? 0 : drawDuration,
              ease: EASE_LUXURY,
            }}
          />

          {/* 2. Rich maroon gradient ribbon fills in cleanly after the draw */}
          <motion.path
            d={INFINITY_PATH}
            stroke="url(#cf-loader-ribbon)"
            strokeWidth="14"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{
              duration: prefersReducedMotion ? 0 : fillDuration,
              delay: prefersReducedMotion ? 0 : fillDelay,
              ease: EASE_LUXURY,
            }}
          />

          {/* Subtle center interlock depth shadow */}
          <motion.path
            d="M 74 34 L 106 66"
            stroke="url(#cf-loader-shadow)"
            strokeWidth="16"
            strokeLinecap="round"
            initial={prefersReducedMotion ? { opacity: 0.7 } : { opacity: 0 }}
            animate={{ opacity: 0.7 }}
            transition={{
              duration: prefersReducedMotion ? 0 : fillDuration,
              delay: prefersReducedMotion ? 0 : fillDelay + 0.08,
              ease: EASE_LUXURY,
            }}
          />

          {/* 3. Continuous glowing light streak travelling around the loop */}
          {!prefersReducedMotion && (
            <motion.path
              d={INFINITY_PATH}
              stroke="#FFFFFF"
              strokeOpacity={0.85}
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeDasharray="34 320"
              filter="url(#cf-streak-glow)"
              initial={{ strokeDashoffset: 354, opacity: 0 }}
              animate={{
                strokeDashoffset: [354, 0],
                opacity: [0, 0.9, 0.9, 0],
              }}
              transition={{
                duration: 1.75,
                delay: short ? 0.1 : 0.45,
                repeat: Infinity,
                ease: 'linear',
              }}
            />
          )}
        </svg>
      </div>

      {/* Wordmark: "Clause" (#A30021) + "Flow" (white) */}
      <div
        aria-label="ClauseFlow"
        className="relative z-10 mt-3 flex items-baseline font-['Plus_Jakarta_Sans',sans-serif] text-[30px] leading-none tracking-[-0.03em] sm:text-[34px]"
      >
        {prefersReducedMotion || short ? (
          <>
            <span className="font-semibold text-[#A30021]">Clause</span>
            <span className="font-light text-white">Flow</span>
          </>
        ) : (
          <>
            <span className="inline-flex overflow-hidden font-semibold text-[#A30021]">
              {CLAUSE_LETTERS.map((char, idx) => (
                <motion.span
                  key={`c-${idx}`}
                  initial={{ y: 18, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{
                    duration: 0.42,
                    delay: 0.72 + idx * 0.045,
                    ease: EASE_LUXURY,
                  }}
                  className="inline-block"
                >
                  {char}
                </motion.span>
              ))}
            </span>
            <span className="inline-flex overflow-hidden font-light text-white">
              {FLOW_LETTERS.map((char, idx) => (
                <motion.span
                  key={`f-${idx}`}
                  initial={{ y: 18, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{
                    duration: 0.42,
                    delay: 0.72 + (CLAUSE_LETTERS.length + idx) * 0.045,
                    ease: EASE_LUXURY,
                  }}
                  className="inline-block"
                >
                  {char}
                </motion.span>
              ))}
            </span>
          </>
        )}
      </div>

      {/* Tagline: fades in last */}
      <motion.p
        initial={prefersReducedMotion || short ? { opacity: 1 } : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={
          prefersReducedMotion || short
            ? { duration: 0.2 }
            : { duration: 0.48, delay: 1.32, ease: EASE_LUXURY }
        }
        className="relative z-10 mt-2 font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-medium uppercase tracking-[0.26em] text-white/50 sm:text-[10.5px]"
      >
        AI CONTRACT INTELLIGENCE
      </motion.p>
    </div>
  )
}
