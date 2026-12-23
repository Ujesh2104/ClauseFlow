import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { EASE_LUXURY, LUXURY_SPRING } from '../lib/motion'
import { HERO_VIDEO_LIST } from '../lib/videoAssets'

const TYPING_PHRASES = ['clearly understood.', 'checked for risk.', 'ready to sign.']

export default function HeroSection({ isReady = true }) {
  const videoRefs = useRef([])
  const [activeIdx, setActiveIdx] = useState(0)

  // Typewriter state for the italicized second line
  const [phraseIdx, setPhraseIdx] = useState(0)
  const [typedText, setTypedText] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)

  // Play each clip once from frame 0, then pause inactive clips after the 700ms crossfade
  useEffect(() => {
    const activeEl = videoRefs.current[activeIdx]
    if (activeEl) {
      activeEl.muted = true
      activeEl.currentTime = 0
      const p = activeEl.play()
      if (p && typeof p.catch === 'function') {
        p.catch(() => {})
      }
    }

    const pauseTimers = videoRefs.current.map((el, idx) => {
      if (!el || idx === activeIdx) return null
      return setTimeout(() => {
        el.pause()
      }, 750)
    })

    return () => {
      pauseTimers.forEach((t) => t && clearTimeout(t))
    }
  }, [activeIdx])

  // Smooth typewriter cycle triggered once the preloader lifts
  useEffect(() => {
    if (!isReady) return

    const currentPhrase = TYPING_PHRASES[phraseIdx]
    let timeoutId

    if (!isDeleting && typedText.length < currentPhrase.length) {
      timeoutId = setTimeout(
        () => setTypedText(currentPhrase.slice(0, typedText.length + 1)),
        typedText.length === 0 ? 320 : 68,
      )
    } else if (!isDeleting && typedText.length === currentPhrase.length) {
      timeoutId = setTimeout(() => setIsDeleting(true), 1900)
    } else if (isDeleting && typedText.length > 0) {
      timeoutId = setTimeout(
        () => setTypedText(currentPhrase.slice(0, typedText.length - 1)),
        38,
      )
    } else {
      timeoutId = setTimeout(() => {
        setIsDeleting(false)
        setPhraseIdx((prev) => (prev + 1) % TYPING_PHRASES.length)
      }, 220)
    }

    return () => clearTimeout(timeoutId)
  }, [isReady, phraseIdx, typedText, isDeleting])

  const handleVideoEnded = (idx) => {
    if (idx !== activeIdx) return
    setActiveIdx((prev) => (prev + 1) % HERO_VIDEO_LIST.length)
  }

  return (
    <section
      aria-label="ClauseFlow Hero"
      className="relative h-[100dvh] min-h-[600px] w-full overflow-hidden bg-[#0A0A0A] sm:min-h-[640px]"
    >
      {/* Layer 1: Stacked Preloaded Full-Screen Videos — play once each, then crossfade */}
      {HERO_VIDEO_LIST.map((vid, idx) => {
        const isActive = idx === activeIdx
        return (
          <video
            key={vid.id}
            ref={(el) => {
              videoRefs.current[idx] = el
            }}
            src={vid.src}
            autoPlay={idx === 0}
            muted
            playsInline
            preload="auto"
            onEnded={() => handleVideoEnded(idx)}
            style={{ transition: 'opacity 700ms ease-in-out' }}
            className={`absolute inset-0 h-full w-full origin-top-left scale-[1.12] object-cover ${
              isActive ? 'z-[1] opacity-100' : 'z-0 opacity-0'
            }`}
          />
        )
      })}

      {/* Layer 2: Centered Rich Dark + Subtle Maroon Vignette Overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-b from-[#0A0A0A]/65 via-[#0A0A0A]/45 to-[#0A0A0A]/80"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[2] bg-[radial-gradient(circle_at_center,rgba(74,0,18,0.18)_0%,rgba(10,10,10,0.4)_75%)]"
      />

      {/* Seamless Bottom Fade Into #0A0A0A Canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[5] h-40 bg-gradient-to-b from-transparent via-[#0A0A0A]/75 to-[#0A0A0A]"
      />

      {/* Layer 3: Perfectly Centered Foreground Content */}
      <div className="relative z-10 mx-auto flex h-full max-w-4xl flex-col items-center justify-center px-5 pt-20 pb-12 text-center sm:px-6 sm:pt-14 sm:pb-0">
        {/* Headline — Editorial Instrument Serif (upright + italic typed line) */}
        <h1 className="font-['Instrument_Serif',serif] text-[clamp(2.35rem,9.2vw,5.5rem)] font-normal leading-[1.06] tracking-[-0.02em] text-white">
          <div className="overflow-hidden pb-1">
            <motion.span
              className="block"
              initial={{ y: '110%' }}
              animate={isReady ? { y: 0 } : { y: '110%' }}
              transition={{ duration: 0.75, delay: 0.15, ease: EASE_LUXURY }}
            >
              Every clause,
            </motion.span>
          </div>
          <div className="flex min-h-[1.15em] items-center justify-center overflow-hidden pb-1">
            <motion.span
              initial={{ opacity: 0 }}
              animate={isReady ? { opacity: 1 } : { opacity: 0 }}
              transition={{ duration: 0.4, delay: 0.25, ease: EASE_LUXURY }}
              className="inline-flex max-w-full flex-wrap items-baseline justify-center italic text-white/95"
            >
              <span className="break-words">{typedText}</span>
              <motion.span
                aria-hidden="true"
                animate={{ opacity: [1, 1, 0, 0] }}
                transition={{
                  duration: 0.9,
                  repeat: Infinity,
                  times: [0, 0.48, 0.5, 1],
                  ease: 'linear',
                }}
                className="ml-1.5 inline-block h-[0.78em] w-[2.5px] shrink-0 translate-y-[0.06em] rounded-full bg-[#8B001C] shadow-[0_0_10px_rgba(184,0,37,0.85)]"
              />
            </motion.span>
          </div>
        </h1>

        {/* Subtitle — Plus Jakarta Sans */}
        <motion.p
          initial={{ opacity: 0, y: 14 }}
          animate={isReady ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
          transition={{ duration: 0.7, delay: 0.42, ease: EASE_LUXURY }}
          className="mt-6 max-w-xl font-['Plus_Jakarta_Sans',sans-serif] text-base leading-relaxed text-[#D4D4D8] md:text-lg"
        >
          Store, review and approve your contracts in one place, and never miss an important date.
        </motion.p>

        {/* Primary Call-to-Action — Plus Jakarta Sans */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={isReady ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.95 }}
          transition={{ duration: 0.6, delay: 0.56, ease: EASE_LUXURY }}
          className="mt-8"
        >
          <motion.div
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.985 }}
            transition={LUXURY_SPRING}
            className="inline-block"
          >
            <Link
              to="/auth"
              className="group inline-flex items-center justify-center gap-2 rounded-full bg-[#8B001C] px-8 py-3.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white transition-all hover:bg-[#B80025] hover:shadow-[0_14px_32px_-8px_rgba(139,0,28,0.65)]"
            >
              <span>Get Started</span>
              <ArrowRight
                size={16}
                strokeWidth={2}
                className="transition-transform duration-300 group-hover:translate-x-1"
              />
            </Link>
          </motion.div>
        </motion.div>
      </div>

      {/* Minimal Scroll Indicator (Bottom Center) */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={isReady ? { opacity: 1 } : { opacity: 0 }}
        transition={{ duration: 0.6, delay: 0.75, ease: EASE_LUXURY }}
        className="pointer-events-none absolute bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-1/2 z-10 -translate-x-1/2 [@media(max-height:560px)]:hidden"
      >
        <div className="relative h-10 w-[1px] overflow-hidden bg-white/25">
          <motion.span
            initial={{ y: '-100%' }}
            animate={{ y: '260%' }}
            transition={{
              duration: 2.2,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            className="absolute top-0 left-0 h-4 w-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.85)]"
          />
        </div>
      </motion.div>
    </section>
  )
}
