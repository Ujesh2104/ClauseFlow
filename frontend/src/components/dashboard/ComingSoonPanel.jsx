import { motion } from 'framer-motion'
import { EASE_LUXURY } from '../../lib/motion'

export default function ComingSoonPanel({ title, description, icon: Icon }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: EASE_LUXURY }}
      className="flex min-h-[380px] flex-col items-center justify-center rounded-[24px] border border-white/10 bg-[#141416] px-6 py-16 text-center"
    >
      {Icon && (
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#8B001C]/40 bg-[#8B001C]/15 text-white">
          <Icon size={24} strokeWidth={1.7} />
        </span>
      )}
      <span className="mt-5 inline-flex rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.18em] text-white/60">
        Coming soon
      </span>
      <h2 className="mt-4 font-['Instrument_Serif',serif] text-4xl font-normal tracking-[-0.02em] text-white">
        {title}
      </h2>
      <p className="mt-2 max-w-md font-['Plus_Jakarta_Sans',sans-serif] text-sm leading-relaxed text-white/55">
        {description}
      </p>
    </motion.div>
  )
}
