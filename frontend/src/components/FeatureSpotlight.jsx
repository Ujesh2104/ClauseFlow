import { useRef } from 'react'
import {
  motion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion'
import { Check, ChevronRight } from 'lucide-react'
import { LUXURY_SPRING } from '../lib/motion'

const RISK_POINTS = [
  { x: 24, y: 34, label: 'Q1' },
  { x: 112, y: 58, label: 'Q2' },
  { x: 200, y: 78, label: 'Q3' },
  { x: 288, y: 102, label: 'Q4' },
]

const RISK_LINE_PATH =
  'M 24 34 C 60 40, 78 52, 112 58 C 146 64, 168 74, 200 78 C 234 83, 260 95, 288 102'
const DRAFT_PATH = 'M 20 96 C 65 88, 95 46, 150 54 C 200 62, 232 28, 290 24'
const APPROVED_PATH = 'M 20 106 C 72 98, 108 82, 156 76 C 210 70, 240 62, 290 56'

function RiskCard({ linePathLength = 1 }) {
  return (
    <article className="rounded-[28px] border border-white/15 bg-gradient-to-br from-[#8B001C] to-[#5E0012] p-5 text-white shadow-[0_28px_70px_-18px_rgba(139,0,28,0.45)] sm:p-6">
      <div className="flex items-start justify-between gap-3 border-b border-white/15 pb-3">
        <div>
          <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-bold uppercase tracking-[0.16em] text-white/80">
            01 · RISK INDEX
          </p>
          <h3 className="mt-1 font-['Instrument_Serif',serif] text-2xl leading-tight font-normal text-white">
            Risk at a Glance
          </h3>
        </div>
        <span className="shrink-0 rounded-full border border-white/15 bg-black/30 px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-medium text-white/90">
          FY2026
        </span>
      </div>

      <div className="mt-4 rounded-2xl border border-white/10 bg-black/25 p-4">
        <div className="mb-1.5 flex items-center justify-between text-[10.5px] font-medium text-white/80">
          <span>Risky clauses</span>
          <span className="font-semibold text-white">-75.6% YoY</span>
        </div>

        <svg viewBox="0 0 312 136" className="h-32 w-full overflow-visible" fill="none">
          {[32, 62, 92, 120].map((gy) => (
            <line
              key={gy}
              x1="16"
              y1={gy}
              x2="296"
              y2={gy}
              stroke="rgba(255,255,255,0.16)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          ))}
          <motion.path
            d={RISK_LINE_PATH}
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinecap="round"
            style={{ pathLength: linePathLength }}
          />
          {RISK_POINTS.map((pt, idx) => (
            <g key={pt.label}>
              {idx === RISK_POINTS.length - 1 && (
                <motion.circle
                  cx={pt.x}
                  cy={pt.y}
                  r="7"
                  fill="none"
                  stroke="rgba(255,255,255,0.65)"
                  strokeWidth="1.4"
                  animate={{ r: [5, 11, 5], opacity: [0.85, 0, 0.85] }}
                  transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r="4.2"
                fill="#6B0015"
                stroke="#FFFFFF"
                strokeWidth="2.4"
              />
              <text
                x={pt.x}
                y={133}
                textAnchor="middle"
                className="fill-white/75 font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-medium"
              >
                {pt.label}
              </text>
            </g>
          ))}
        </svg>
      </div>

      <p className="mt-3.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm leading-relaxed text-white/85 md:text-[12.5px]">
        Real-time clause scoring highlights risk reduction across every quarterly renewal cycle.
      </p>
    </article>
  )
}

function RedlineCard({ linePathLength = 1 }) {
  return (
    <article className="rounded-[28px] border border-white/15 bg-gradient-to-br from-[#8B001C] to-[#5E0012] p-5 text-white shadow-[0_28px_70px_-18px_rgba(139,0,28,0.45)] sm:p-6">
      <div className="flex items-start justify-between gap-3 border-b border-white/15 pb-3">
        <div>
          <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-bold uppercase tracking-[0.16em] text-white/80">
            02 · REDLINING
          </p>
          <h3 className="mt-1 font-['Instrument_Serif',serif] text-2xl leading-tight font-normal text-white">
            Changes, Round by Round
          </h3>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-black/30 px-2.5 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-medium text-white/90">
          <motion.span
            aria-hidden="true"
            animate={{ opacity: [1, 0.3, 1], scale: [1, 1.35, 1] }}
            transition={{ duration: 1.9, repeat: Infinity, ease: 'easeInOut' }}
            className="h-1.5 w-1.5 rounded-full bg-white"
          />
          Demo data
        </span>
      </div>

      <div className="mt-4 rounded-2xl border border-white/10 bg-black/25 p-4">
        <div className="mb-1.5 flex items-center gap-4 text-[10.5px] font-medium">
          <span className="inline-flex items-center gap-1.5 text-white">
            <span className="h-2 w-2 rounded-full bg-white" />
            Draft v1
          </span>
          <span className="inline-flex items-center gap-1.5 text-white/75">
            <span className="h-2 w-2 rounded-full bg-white/65" />
            Approved
          </span>
        </div>

        <svg viewBox="0 0 310 120" className="h-28 w-full overflow-visible" fill="none">
          {[28, 60, 94].map((gy) => (
            <line
              key={gy}
              x1="16"
              y1={gy}
              x2="294"
              y2={gy}
              stroke="rgba(255,255,255,0.16)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          ))}
          <path
            d={`${DRAFT_PATH} L 290 112 L 20 112 Z`}
            fill="rgba(255, 255, 255, 0.16)"
          />
          <path
            d={`${APPROVED_PATH} L 290 112 L 20 112 Z`}
            fill="rgba(0, 0, 0, 0.22)"
          />
          <motion.path
            d={DRAFT_PATH}
            stroke="#FFFFFF"
            strokeWidth="2.6"
            strokeLinecap="round"
            style={{ pathLength: linePathLength }}
          />
          <motion.path
            d={APPROVED_PATH}
            stroke="rgba(255,255,255,0.65)"
            strokeWidth="2.2"
            strokeLinecap="round"
            style={{ pathLength: linePathLength }}
          />
        </svg>
      </div>

      <ul className="mt-3.5 flex flex-col gap-1.5">
        {[
          'Side-by-side clause comparison across every round',
          'See what changed between drafts',
        ].map((line) => (
          <li
            key={line}
            className="flex items-start gap-2 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-white/90 md:text-[12px]"
          >
            <Check size={13} strokeWidth={2.5} className="mt-0.5 shrink-0 text-white" />
            <span>{line}</span>
          </li>
        ))}
      </ul>
    </article>
  )
}

function AmbientRings() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <motion.svg
        viewBox="0 0 600 600"
        fill="none"
        animate={{ rotate: [0, 360], scale: [1, 1.04, 1] }}
        transition={{
          rotate: { duration: 48, repeat: Infinity, ease: 'linear' },
          scale: { duration: 9, repeat: Infinity, ease: 'easeInOut' },
        }}
        className="absolute -top-36 -right-36 h-[420px] w-[420px] opacity-35 md:h-[560px] md:w-[560px] md:opacity-40"
      >
        <circle cx="300" cy="300" r="240" stroke="rgba(255,255,255,0.12)" strokeWidth="1" strokeDasharray="5 10" />
        <ellipse cx="300" cy="300" rx="195" ry="155" stroke="rgba(200,29,61,0.35)" strokeWidth="1.2" transform="rotate(-20 300 300)" />
        <ellipse cx="300" cy="300" rx="150" ry="120" stroke="rgba(255,255,255,0.09)" strokeWidth="0.9" transform="rotate(35 300 300)" />
        <circle cx="540" cy="300" r="3" fill="#C81D3D" />
      </motion.svg>
    </div>
  )
}

function HeaderBadgeAndTitle() {
  return (
    <div className="relative z-20 max-w-md">
      <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.16em] text-white backdrop-blur-md">
        <motion.span
          aria-hidden="true"
          animate={{ scale: [1, 1.45, 1], opacity: [1, 0.45, 1] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
          className="h-1.5 w-1.5 rounded-full bg-[#C81D3D]"
        />
        YOUR CONTRACT STORY
      </span>

      <h2 className="mt-4 font-['Instrument_Serif',serif] text-[clamp(2rem,8vw,3rem)] leading-[1.04] font-normal tracking-[-0.02em] text-white">
        Your Contracts, Over Time.
      </h2>
    </div>
  )
}

export default function FeatureSpotlight() {
  const sectionRef = useRef(null)

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start end', 'center center'],
  })

  const p = useSpring(scrollYProgress, {
    stiffness: 85,
    damping: 22,
    restDelta: 0.001,
  })

  // Desktop (>= md) scroll-driven transforms
  const boxScale = useTransform(p, [0, 1], [0.62, 1])
  const boxY = useTransform(p, [0, 1], [80, 0])
  const boxRadius = useTransform(p, [0, 1], [52, 36])
  const boxOpacity = useTransform(p, [0, 0.45], [0.45, 1])

  const card1X = useTransform(p, [0.08, 0.52, 0.92], ['32%', '0%', '-40%'])
  const card1Y = useTransform(p, [0.08, 0.52, 0.92], [44, 0, -14])
  const card1Scale = useTransform(p, [0.08, 0.52, 0.92], [0.85, 1, 0.88])
  const card1Opacity = useTransform(p, [0.08, 0.4, 0.92], [0, 1, 0.45])
  const card1LineLength = useTransform(p, [0.18, 0.58], [0, 1])

  const card2X = useTransform(p, [0.48, 0.96], ['28%', '4%'])
  const card2Y = useTransform(p, [0.48, 0.96], [120, 0])
  const card2Scale = useTransform(p, [0.48, 0.96], [0.86, 1])
  const card2Opacity = useTransform(p, [0.48, 0.78], [0, 1])
  const card2LineLength = useTransform(p, [0.62, 1], [0, 1])

  const barScaleX = useTransform(p, [0, 1], [0, 1])

  const handleToggleStage = () => {
    const el = sectionRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const elCenter = window.scrollY + rect.top + rect.height / 2
    const centerAlignedY = Math.max(0, elCenter - window.innerHeight / 2)
    const card1ViewY = Math.max(0, centerAlignedY - window.innerHeight * 0.28)
    const targetY = scrollYProgress.get() < 0.7 ? centerAlignedY : card1ViewY
    window.scrollTo({
      top: targetY,
      behavior: 'smooth',
    })
  }

  return (
    <section
      ref={sectionRef}
      id="spotlight"
      aria-label="Contract Intelligence Showcase"
      className="relative overflow-x-clip bg-[#0A0A0A] px-4 py-14 text-white sm:px-6 md:py-28"
    >
      {/* Mobile Branch (< 768px): Separate DOM tree so zero desktop scroll transforms or opacity:0 can ever leak */}
      <div className="relative mx-auto flex h-auto min-h-fit w-full max-w-2xl flex-col gap-6 overflow-hidden rounded-[28px] border border-white/10 bg-[#000000] px-5 py-7 sm:px-8 sm:py-9 md:hidden">
        <AmbientRings />
        <HeaderBadgeAndTitle />

        <div className="relative z-10 flex w-full flex-col gap-5">
          <motion.div
            initial={{ opacity: 1, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.1 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            className="w-full"
          >
            <RiskCard linePathLength={1} />
          </motion.div>

          <motion.div
            initial={{ opacity: 1, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.1 }}
            transition={{ duration: 0.45, delay: 0.08, ease: 'easeOut' }}
            className="w-full"
          >
            <RedlineCard linePathLength={1} />
          </motion.div>
        </div>

        <p className="relative z-20 max-w-md font-['Plus_Jakarta_Sans',sans-serif] text-sm leading-relaxed text-white/75">
          Follow each agreement from first draft to signature. Scroll to see how risk and changes unfold.
        </p>
      </div>

      {/* Tablet / Desktop Branch (>= 768px): Full scroll-driven enlarge & overlapping card handoff */}
      <motion.div
        style={{
          scale: boxScale,
          y: boxY,
          borderRadius: boxRadius,
          opacity: boxOpacity,
          transformOrigin: 'center top',
        }}
        className="relative mx-auto hidden min-h-[600px] w-full max-w-7xl flex-col justify-between overflow-hidden rounded-[36px] border border-white/10 bg-[#000000] p-10 will-change-transform md:flex lg:p-14"
      >
        <AmbientRings />
        <HeaderBadgeAndTitle />

        <div className="relative z-10 my-6 flex min-h-[350px] w-full items-center justify-center lg:my-0 lg:justify-end lg:pr-10">
          <div className="relative flex h-[350px] w-full max-w-[440px] items-center justify-center">
            <motion.div
              style={{
                x: card1X,
                y: card1Y,
                scale: card1Scale,
                opacity: card1Opacity,
              }}
              className="absolute inset-x-0 z-10 mx-auto w-full max-w-[400px] will-change-transform"
            >
              <RiskCard linePathLength={card1LineLength} />
            </motion.div>

            <motion.div
              style={{
                x: card2X,
                y: card2Y,
                scale: card2Scale,
                opacity: card2Opacity,
              }}
              className="absolute inset-x-0 z-20 mx-auto w-full max-w-[410px] will-change-transform"
            >
              <RedlineCard linePathLength={card2LineLength} />
            </motion.div>
          </div>
        </div>

        <div className="relative z-20 flex flex-row items-end justify-between gap-5">
          <p className="max-w-md font-['Plus_Jakarta_Sans',sans-serif] text-[15px] leading-relaxed text-white/70">
            Follow each agreement from first draft to signature. Scroll to see how risk and changes unfold.
          </p>

          <motion.button
            type="button"
            onClick={handleToggleStage}
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.94 }}
            transition={LUXURY_SPRING}
            aria-label="Toggle between Risk Index and Redline Velocity"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white shadow-lg transition-colors duration-300 hover:bg-white hover:text-[#0A0A0A]"
          >
            <ChevronRight size={20} strokeWidth={2} />
          </motion.button>
        </div>

        <motion.div
          aria-hidden="true"
          style={{ scaleX: barScaleX }}
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] origin-left bg-[#C81D3D]"
        />
      </motion.div>
    </section>
  )
}
