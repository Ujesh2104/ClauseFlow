import { Link, Navigate, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft } from 'lucide-react'
import Footer from '../components/Footer'
import { getFeatureBySlug } from '../data/features'
import { EASE_LUXURY } from '../lib/motion'

export default function FeaturePage() {
  const { slug } = useParams()
  const feature = getFeatureBySlug(slug)

  if (!feature) {
    return <Navigate to="/" replace />
  }

  return (
    <div className="flex min-h-[100dvh] flex-col overflow-x-clip bg-[#0A0A0A] text-white">
      {/* Top Bar */}
      <header className="relative z-20 w-full bg-transparent pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex min-h-[76px] max-w-7xl items-center justify-between px-4 py-3 sm:min-h-[84px] sm:px-6 sm:py-4">
          <Link
            to="/"
            aria-label="ClauseFlow Home"
            className="inline-flex min-h-[44px] shrink-0 items-center transition-opacity duration-200 hover:opacity-85"
          >
            <img
              src="/images/logo-dark.png"
              alt="ClauseFlow"
              className="block h-9 w-auto object-contain sm:h-11"
            />
          </Link>

          <Link
            to="/"
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-white/65 transition-colors duration-200 hover:text-white"
          >
            <ArrowLeft size={15} strokeWidth={1.8} />
            <span>Back to home</span>
          </Link>
        </div>
      </header>

      {/* Main Feature Placeholder Content */}
      <main className="relative flex flex-1 items-center justify-center px-6 py-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#8B001C]/[0.14] blur-[130px]"
        />

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: EASE_LUXURY }}
          className="relative z-10 w-full max-w-xl rounded-[28px] border border-white/10 bg-[#141416] p-8 text-center shadow-[0_32px_90px_-20px_rgba(0,0,0,0.85)] sm:p-12"
        >
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.2em] text-white/55">
              {feature.group}
            </span>
            {feature.status === 'soon' && (
              <span className="rounded-full border border-[#8B001C]/50 bg-[#8B001C]/20 px-3 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[10px] font-semibold uppercase tracking-[0.14em] text-white">
                Coming soon
              </span>
            )}
          </div>

          <h1 className="mt-5 font-['Instrument_Serif',serif] text-[clamp(2.5rem,9vw,3.75rem)] leading-[1.06] font-normal tracking-[-0.02em] text-white">
            {feature.name}
          </h1>

          <p className="mx-auto mt-4 max-w-md font-['Plus_Jakarta_Sans',sans-serif] text-base leading-relaxed text-white/65">
            {feature.description}
          </p>

          <Link
            to="/"
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-[#8B001C] px-7 py-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white transition-colors duration-200 hover:bg-white hover:text-[#0A0A0A]"
          >
            <ArrowLeft size={15} strokeWidth={2} />
            <span>Back to home</span>
          </Link>
        </motion.div>
      </main>

      <Footer />
    </div>
  )
}
