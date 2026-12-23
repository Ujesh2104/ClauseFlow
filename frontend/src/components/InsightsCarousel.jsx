import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AnimatePresence,
  animate,
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion'
import {
  AlertTriangle,
  ArrowUpRight,
  BellRing,
  CheckCircle2,
  GitBranch,
  GitCompareArrows,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { getFeatureBySlug } from '../data/features'
import { EASE_LUXURY, SCROLL_SPRING, VIEWPORT_REPLAY } from '../lib/motion'

const toImageUrl = (filename) => `/images/${encodeURIComponent(filename)}`

const CAPABILITIES = [
  {
    number: '01',
    featureSlug: 'askclause',
    category: 'INTELLIGENCE',
    title: 'Ask. Get Answers.',
    description:
      'Ask a question about your contract and see the clause behind the answer.',
    metric: '99.2% extraction accuracy',
    image: toImageUrl('Legal_advisor_reviewing_tablet_50183d6c.png'),
    icon: Sparkles,
    highlights: [
      'Parses unstructured PDFs, MSAs, SOWs, and multi-round amendments in seconds.',
      'Maps counterparties, renewal windows, and governing law into structured metadata.',
      'Eliminates manual spreadsheet entry for legal operations and sales teams.',
    ],
  },
  {
    number: '02',
    featureSlug: 'risklens',
    category: 'RISK CONTROL',
    title: 'Spot Risk Early',
    description:
      'See risky terms highlighted before you sign.',
    metric: 'Cuts triage cycles by ~60%',
    image: toImageUrl('Legal_advisor_reviewing_tablet_9cfe6054.png'),
    icon: AlertTriangle,
    highlights: [
      'Scores clauses against your enterprise playbook with clear severity bands.',
      'Flags uncapped liability, unfavorable IP clauses, and silent auto-renewals.',
      'Surfaces recommended fallback wording directly alongside each flagged clause.',
    ],
  },
  {
    number: '03',
    featureSlug: 'redline-diff',
    category: 'COLLABORATION',
    title: 'Every Change, Visible',
    description:
      'Compare drafts side by side and accept what works.',
    metric: '100% attributed draft history',
    image: toImageUrl('Executives_reviewing_folders_at_…_92945891.png'),
    icon: GitCompareArrows,
    highlights: [
      'Compare redlines inline or side-by-side between internal and external counsel.',
      'Accept, reject, or comment on individual clauses with timestamped attribution.',
      'Lock approved snapshots automatically before execution.',
    ],
  },
  {
    number: '04',
    featureSlug: 'flowgate',
    category: 'AUTOMATION',
    title: 'Approvals Without the Chase',
    description:
      'Know who needs to act, and what happens next.',
    metric: '3.4× faster sign-off',
    image: toImageUrl('Executive_signing_document_with_pen_e608990f.png'),
    icon: GitBranch,
    highlights: [
      'Enforces Draft → In Review → Approved → Executed lifecycle guardrails.',
      'Triggers parallel reviews across Legal, Finance, and Sales automatically.',
      'Sends escalation nudges before stalled deals miss quarter-end deadlines.',
    ],
  },
  {
    number: '05',
    featureSlug: 'renewradar',
    category: 'ANALYTICS',
    title: 'Never Miss a Renewal',
    description:
      'See what expires next, before it catches you out.',
    metric: 'Zero missed 30-day alerts',
    image: toImageUrl('Conference_room_with_calendar_board_e3439456.png'),
    icon: BellRing,
    highlights: [
      'Daily background scanning flags executed agreements expiring within 30 days.',
      'Aggregates contract exposure and renewal pipeline value across parent MSAs.',
      'Equips leadership with real-time cycle-time and bottleneck analytics.',
    ],
  },
  {
    number: '06',
    featureSlug: 'audit-trail',
    category: 'GOVERNANCE',
    title: 'A Record of Every Step',
    description:
      'See who did what, and when.',
    metric: 'Tamper-evident event log',
    image: toImageUrl('Modern_towers_connected_by_skybr…_6357ca8c.png'),
    icon: ShieldCheck,
    highlights: [
      'Granular workspace permissions scoped strictly for Sales, Legal, and Admin.',
      'Append-only audit trail recording every view, edit, approval, and export.',
      'Instant retrieval via natural-language search across the entire repository.',
    ],
  },
]

function MorphCard({ item, shape, showArc, arcSide, isDesktop, activeCard, onToggle }) {
  const prefersReducedMotion = useReducedMotion()
  const cardRef = useRef(null)
  const frameRef = useRef(null)
  const [cardWidth, setCardWidth] = useState(440)
  const [isHovered, setIsHovered] = useState(false)

  const isPill = shape === 'pill'
  const isActive = activeCard === item.number
  const halfWidth = Math.max(40, Math.round(cardWidth / 2))
  const feature = getFeatureBySlug(item.featureSlug)
  const featureLabel = feature?.name || item.category
  const featureHref = `/features/${feature?.slug || item.featureSlug}`

  // Keep R strictly equal to half of the card width
  useEffect(() => {
    const el = frameRef.current
    if (!el) return
    const updateWidth = () => {
      const next = el.getBoundingClientRect().width
      if (next > 0) setCardWidth(next)
    }
    updateWidth()
    const observer = new ResizeObserver(updateWidth)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Animated border radius R: halfWidth resting -> 40px on desktop hover
  const cornerRadius = useMotionValue(halfWidth)
  useEffect(() => {
    const target = isHovered && isDesktop ? 40 : halfWidth
    if (prefersReducedMotion) {
      cornerRadius.set(target)
      return
    }
    const controls = animate(cornerRadius, target, {
      duration: 0.5,
      ease: EASE_LUXURY,
    })
    return () => controls.stop()
  }, [isHovered, isDesktop, halfWidth, prefersReducedMotion, cornerRadius])

  // Continuous scroll-scrubbed morph: starts as a small circle, opens into full shape
  const { scrollYProgress } = useScroll({
    target: cardRef,
    offset: ['start end', 'center center'],
  })
  const p = useSpring(scrollYProgress, SCROLL_SPRING)

  const insetY = useTransform(p, [0, 1], isPill ? [23.75, 0] : [18, 0])
  const insetX = useTransform(p, [0, 1], isPill ? [15, 0] : [18, 0])
  const clipPath = useMotionTemplate`inset(${insetY}% ${insetX}% round ${cornerRadius}px)`
  const staticClipPath = useMotionTemplate`inset(0% 0% round ${cornerRadius}px)`

  // Image inside zooms out gently (1.25 -> 1)
  const imgScale = useTransform(p, [0, 1], [1.25, 1])

  // Arrow button scales 0 -> 1 when morph is ~70% done
  const arrowScale = useTransform(p, [0.65, 0.85], [0, 1])

  // Label, title, and description fade in right after
  const textOpacity = useTransform(p, [0.72, 0.96], [0, 1])
  const textY = useTransform(p, [0.72, 0.96], [20, 0])

  // Decorative maroon SVG circular arc drawn on scroll
  const arcPathLength = useTransform(p, [0.1, 0.88], [0, 1])

  return (
    <div
      ref={cardRef}
      className={`relative mx-auto w-full max-w-[280px] sm:max-w-[340px] md:mx-0 md:max-w-none ${
        isActive ? 'z-30' : 'z-10'
      }`}
    >
      {/* Thin Maroon SVG Circle Arc Behind Card (opacity 0.4) */}
      {showArc && (
        <svg
          aria-hidden="true"
          viewBox="0 0 420 420"
          fill="none"
          className={`pointer-events-none absolute -z-10 h-[250px] w-[250px] sm:h-[420px] sm:w-[420px] md:h-[440px] md:w-[440px] ${
            arcSide === 'left'
              ? '-top-8 -left-8 sm:-top-14 sm:-left-24'
              : '-top-8 -right-8 sm:-top-10 sm:-right-24'
          }`}
        >
          <motion.circle
            cx="210"
            cy="210"
            r="192"
            stroke="#8B001C"
            strokeOpacity={0.4}
            strokeWidth="1.25"
            strokeLinecap="round"
            style={{
              pathLength: prefersReducedMotion ? 1 : arcPathLength,
            }}
          />
        </svg>
      )}

      <article
        data-cursor="card"
        onClick={() => onToggle(item.number)}
        onMouseEnter={() => isDesktop && setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        role="button"
        tabIndex={0}
        aria-expanded={isActive}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            onToggle(item.number)
          }
        }}
        className="group cursor-pointer focus:outline-none"
      >
        {/* Outer Relative Frame (button sits OUTSIDE the clipped area) */}
        <div
          ref={frameRef}
          className={`relative w-full ${isPill ? 'aspect-[3/4]' : 'aspect-square'}`}
        >
          {/* Clipped Morphing Image Layer */}
          <motion.div
            style={{
              clipPath: prefersReducedMotion ? staticClipPath : clipPath,
            }}
            className="absolute inset-0 bg-[#141416] will-change-[clip-path]"
          >
            <motion.img
              src={item.image}
              alt={item.title}
              loading="lazy"
              style={{ scale: prefersReducedMotion ? 1 : imgScale }}
              className="h-full w-full object-cover object-center will-change-transform"
            />

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A0A0A]/55 via-transparent to-transparent"
            />
          </motion.div>

          {/* Round Arrow Button — OUTSIDE clipped area, links to /features/{slug} */}
          <motion.div
            style={{ scale: prefersReducedMotion ? 1 : arrowScale }}
            className={`absolute z-20 ${
              isPill
                ? 'right-5 bottom-5 sm:right-6 sm:bottom-6'
                : 'right-4 bottom-4 sm:right-5 sm:bottom-5'
            }`}
          >
            <Link
              to={featureHref}
              aria-label={`Explore ${featureLabel} — ${item.title}`}
              onClick={(event) => event.stopPropagation()}
              className={`flex h-12 w-12 items-center justify-center rounded-full shadow-[0_8px_24px_rgba(0,0,0,0.45)] transition-colors duration-300 hover:bg-[#8B001C] hover:text-white group-hover:bg-[#8B001C] group-hover:text-white ${
                isActive ? 'bg-[#8B001C] text-white' : 'bg-white text-[#0A0A0A]'
              }`}
            >
              <ArrowUpRight className="h-5 w-5" strokeWidth={1.9} />
            </Link>
          </motion.div>
        </div>

        {/* Label, Soon Badge, Title & Description — Fade In Right After Morph */}
        <motion.div
          style={{
            opacity: prefersReducedMotion ? 1 : textOpacity,
            y: prefersReducedMotion ? 0 : textY,
          }}
          className="mt-6 px-1"
        >
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.2em] text-white/75">
              <span className="mr-2 inline-block h-2 w-2 rounded-full bg-[#8B001C] align-middle" />
              <span className="align-middle">{featureLabel}</span>
            </p>
            {feature?.status === 'soon' && (
              <span className="rounded-full border border-[#8B001C]/45 bg-[#8B001C]/15 px-2 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[9.5px] font-semibold uppercase tracking-[0.12em] text-white/90">
                Soon
              </span>
            )}
          </div>

          <h3 className="mt-2 font-['Instrument_Serif',serif] text-[clamp(1.75rem,5vw,2.25rem)] leading-[1.1] font-normal tracking-[-0.015em] text-white decoration-[#8B001C] decoration-1 underline-offset-4 group-hover:underline">
            {item.title}
          </h3>

          <p className="mt-2 max-w-sm font-['Plus_Jakarta_Sans',sans-serif] text-sm leading-relaxed text-white/65 md:text-base">
            {item.description}
          </p>

          <AnimatePresence initial={false}>
            {isActive && (
              <motion.div
                key={`details-${item.number}`}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.5, ease: EASE_LUXURY }}
                className="overflow-hidden text-left"
              >
                <div className="mt-5 rounded-2xl border border-[#8B001C]/40 bg-[#141416]/90 p-5">
                  <p className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B80025]">
                    {item.metric}
                  </p>
                  <ul className="mt-3 flex flex-col gap-2">
                    {item.highlights.map((point) => (
                      <li
                        key={point}
                        className="flex items-start gap-2 font-['Plus_Jakarta_Sans',sans-serif] text-sm leading-snug text-[#E5E5E5] md:text-[13px]"
                      >
                        <CheckCircle2
                          size={14}
                          strokeWidth={2}
                          className="mt-0.5 shrink-0 text-[#B80025]"
                        />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </article>
    </div>
  )
}

export default function InsightsCarousel() {
  const sectionRef = useRef(null)
  const gridRef = useRef(null)
  const rippleTimersRef = useRef([])
  const prefersReducedMotion = useReducedMotion()
  const [activeCard, setActiveCard] = useState(null)
  const [ripples, setRipples] = useState([])
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : true
  )

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)')
    const handleChange = (event) => setIsDesktop(event.matches)
    setIsDesktop(mq.matches)
    mq.addEventListener('change', handleChange)
    return () => mq.removeEventListener('change', handleChange)
  }, [])

  useEffect(() => {
    return () => {
      rippleTimersRef.current.forEach((t) => clearTimeout(t))
    }
  }, [])

  // Right column moves slightly faster on scroll (y: 60 -> -60) on desktop only
  const { scrollYProgress: gridScroll } = useScroll({
    target: gridRef,
    offset: ['start end', 'end start'],
  })
  const smoothGridScroll = useSpring(gridScroll, SCROLL_SPRING)
  const rightColY = useTransform(smoothGridScroll, [0, 1], [60, -60])

  const handleBackgroundClick = (event) => {
    const rect = sectionRef.current?.getBoundingClientRect()
    if (!rect) return
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top

    setRipples((prev) => [...prev, { id, x, y }])

    const timer = setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id))
    }, 900)
    rippleTimersRef.current.push(timer)
  }

  const handleToggleCard = (cardNumber) => {
    setActiveCard((prev) => (prev === cardNumber ? null : cardNumber))
  }

  // Left: pill, circle, pill | Right: circle, pill, circle
  const leftItems = [
    { item: CAPABILITIES[0], shape: 'pill', showArc: true, arcSide: 'left' },
    { item: CAPABILITIES[2], shape: 'circle', showArc: false },
    { item: CAPABILITIES[4], shape: 'pill', showArc: true, arcSide: 'left' },
  ]
  const rightItems = [
    { item: CAPABILITIES[1], shape: 'circle', showArc: true, arcSide: 'right' },
    { item: CAPABILITIES[3], shape: 'pill', showArc: false },
    { item: CAPABILITIES[5], shape: 'circle', showArc: false },
  ]

  return (
    <section
      ref={sectionRef}
      id="insights"
      aria-labelledby="capabilities-heading"
      onClick={handleBackgroundClick}
      className="relative w-full scroll-mt-24 overflow-x-clip bg-[#0A0A0A] py-20 text-white md:py-36"
    >
      {/* Layer 0: Atmospheric Maroon Light Pools + Architectural Dot Grid */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <div className="absolute top-32 -right-40 h-[700px] w-[700px] rounded-full bg-[#8B001C]/20 blur-[140px] md:top-44" />
        <div className="absolute bottom-0 -left-40 h-[650px] w-[650px] rounded-full bg-[#8B001C]/15 blur-[150px]" />
        <div className="absolute top-[45%] left-[35%] h-[500px] w-[500px] rounded-full bg-white/[0.03] blur-[120px]" />

        <div
          className="absolute inset-0 opacity-[0.18]"
          style={{
            backgroundImage: 'radial-gradient(rgba(255,255,255,0.22) 1px, transparent 1px)',
            backgroundSize: '32px 32px',
            maskImage:
              'radial-gradient(ellipse 80% 70% at 50% 50%, #000 35%, transparent 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 80% 70% at 50% 50%, #000 35%, transparent 100%)',
          }}
        />

        <div className="pointer-events-none absolute inset-x-0 top-0 z-[1] h-56 bg-gradient-to-b from-[#0A0A0A] via-[#0A0A0A]/80 to-transparent" />
      </div>

      {/* Layer 1: Click / Tap Ripple Rings */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1] overflow-hidden">
        <AnimatePresence>
          {ripples.map((ripple) => (
            <motion.div
              key={ripple.id}
              initial={{ scale: 0, opacity: 0.7 }}
              animate={{ scale: 4.5, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.9, ease: EASE_LUXURY }}
              style={{ left: ripple.x, top: ripple.y }}
              className="pointer-events-none absolute -mt-12 -ml-12 h-24 w-24 rounded-full border border-[#8B001C]"
            />
          ))}
        </AnimatePresence>
      </div>

      {/* Layer 10: Section Header */}
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={VIEWPORT_REPLAY}
        transition={{ duration: 0.75, ease: EASE_LUXURY }}
        className="relative z-10 mx-auto max-w-6xl px-6 text-center md:text-left"
      >
        <p className="font-['Plus_Jakarta_Sans',sans-serif] text-xs font-semibold uppercase tracking-[0.22em] text-[#B80025]">
          WHAT YOU CAN DO
        </p>
        <h2
          id="capabilities-heading"
          className="mt-4 max-w-2xl font-['Instrument_Serif',serif] text-[clamp(2.25rem,6.5vw,3.75rem)] leading-[1.06] font-normal tracking-[-0.02em] text-white"
        >
          From first draft to{' '}
          <span className="italic text-white/95">final signature.</span>
        </h2>
      </motion.div>

      {/* Layer 10: Staggered 2-Column Scroll-Morphing Editorial Grid */}
      <div
        ref={gridRef}
        className="relative z-10 mx-auto mt-14 grid max-w-6xl grid-cols-1 gap-x-12 gap-y-16 px-5 sm:px-6 md:mt-20 md:grid-cols-2 md:gap-y-32 lg:gap-x-24"
      >
        {/* Left Column: pill, circle, pill (starts lower so right column starts higher) */}
        <div className="flex flex-col gap-16 md:mt-32 md:gap-32">
          {leftItems.map(({ item, shape, showArc, arcSide }) => (
            <MorphCard
              key={item.number}
              item={item}
              shape={shape}
              showArc={showArc}
              arcSide={arcSide}
              isDesktop={isDesktop}
              activeCard={activeCard}
              onToggle={handleToggleCard}
            />
          ))}
        </div>

        {/* Right Column: circle, pill, circle (starts higher & moves faster y: 60 -> -60) */}
        <motion.div
          style={{ y: isDesktop && !prefersReducedMotion ? rightColY : 0 }}
          className="flex flex-col gap-16 md:gap-32"
        >
          {rightItems.map(({ item, shape, showArc, arcSide }) => (
            <MorphCard
              key={item.number}
              item={item}
              shape={shape}
              showArc={showArc}
              arcSide={arcSide}
              isDesktop={isDesktop}
              activeCard={activeCard}
              onToggle={handleToggleCard}
            />
          ))}
        </motion.div>
      </div>
    </section>
  )
}
