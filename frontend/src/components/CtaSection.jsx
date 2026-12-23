import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { EASE_LUXURY, VIEWPORT_REPLAY } from '../lib/motion'

export default function CtaSection() {
  return (
    <section
      aria-label="Get Started Call to Action"
      className="relative z-10 w-full bg-[#0A0A0A] pt-12 pb-20 text-white md:pb-24"
    >
      {/* Centered Minimal CTA Block — Line-by-Line Reveal Then Button */}
      <div className="mx-auto max-w-3xl px-5 text-center sm:px-6">
        <h2 className="font-['Instrument_Serif',serif] text-[clamp(2.25rem,8vw,3.75rem)] leading-[1.06] font-normal tracking-[-0.02em] text-white">
          <motion.span
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_REPLAY}
            transition={{ duration: 0.7, delay: 0, ease: EASE_LUXURY }}
            className="block"
          >
            Your Contracts Know More
          </motion.span>
          <motion.span
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={VIEWPORT_REPLAY}
            transition={{ duration: 0.7, delay: 0.14, ease: EASE_LUXURY }}
            className="block"
          >
            Than You Think.
          </motion.span>
        </h2>

        <motion.p
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_REPLAY}
          transition={{ duration: 0.7, delay: 0.24, ease: EASE_LUXURY }}
          className="mt-5 font-['Plus_Jakarta_Sans',sans-serif] text-base leading-relaxed text-white/60 md:text-lg"
        >
          Know them before they surprise you.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_REPLAY}
          transition={{ duration: 0.7, delay: 0.36, ease: EASE_LUXURY }}
        >
          <motion.div
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.98 }}
            transition={{ duration: 0.25, ease: EASE_LUXURY }}
            className="mt-8 inline-block"
          >
            <Link
              to="/auth"
              className="group inline-flex items-center justify-center gap-2 rounded-full bg-[#8B001C] px-8 py-3.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white transition-colors duration-200 hover:bg-white hover:text-[#0A0A0A]"
            >
              <span>Get Started</span>
              <ArrowRight
                size={15}
                strokeWidth={2}
                className="transition-transform duration-300 group-hover:translate-x-1"
              />
            </Link>
          </motion.div>
        </motion.div>
      </div>
    </section>
  )
}
