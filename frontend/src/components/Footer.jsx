import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { EASE_LUXURY, VIEWPORT_REPLAY } from '../lib/motion'

const FOOTER_COLUMNS = [
  {
    heading: 'Product',
    links: [
      { label: 'Contract Vault', href: '/features/clausevault' },
      { label: 'Contract Flow', href: '/features/flowgate' },
      { label: 'Contract Lens', href: '/features/risklens' },
      { label: 'Contract Bridge', href: '/features/e-signature' },
      { label: 'Contract Pulse', href: '/features/pulsescore' },
    ],
  },
  {
    heading: 'Company',
    links: [
      { label: 'About' },
      { label: 'Careers' },
      { label: 'Press' },
      { label: 'Contact', href: '/auth' },
    ],
  },
  {
    heading: 'Resources',
    links: [
      { label: 'Documentation' },
      { label: 'Help Center' },
      { label: 'Privacy Policy' },
      { label: 'Terms of Service' },
    ],
  },
]

function LinkedInIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
    </svg>
  )
}

function GitHubIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12 2A10 10 0 0 0 2 12c0 4.42 2.87 8.17 6.84 9.5.5.08.66-.23.66-.5v-1.69c-2.77.6-3.36-1.34-3.36-1.34-.46-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.87 1.52 2.34 1.07 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.92 0-1.11.38-2 1.03-2.71-.1-.25-.45-1.29.1-2.64 0 0 .84-.27 2.75 1.02.79-.22 1.65-.33 2.5-.33.85 0 1.71.11 2.5.33 1.91-1.29 2.75-1.02 2.75-1.02.55 1.35.2 2.39.1 2.64.65.71 1.03 1.6 1.03 2.71 0 3.82-2.34 4.66-4.57 4.91.36.31.69.92.69 1.85V21c0 .27.16.59.67.5C19.14 20.16 22 16.42 22 12A10 10 0 0 0 12 2z" />
    </svg>
  )
}

function XIcon({ className }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  )
}

export default function Footer() {
  const prefersReducedMotion = useReducedMotion()

  const socialItems = [
    {
      href: 'https://www.linkedin.com',
      label: 'ClauseFlow on LinkedIn',
      Icon: LinkedInIcon,
      iconClass: 'h-4 w-4',
    },
    {
      href: 'https://x.com',
      label: 'ClauseFlow on X',
      Icon: XIcon,
      iconClass: 'h-3.5 w-3.5',
    },
    {
      href: 'https://github.com',
      label: 'ClauseFlow on GitHub',
      Icon: GitHubIcon,
      iconClass: 'h-4 w-4',
    },
  ]

  const getColumnReveal = (index) =>
    prefersReducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 24 },
          whileInView: { opacity: 1, y: 0 },
          viewport: VIEWPORT_REPLAY,
          transition: {
            duration: 0.65,
            delay: index * 0.08,
            ease: EASE_LUXURY,
          },
        }

  return (
    <div className="relative z-10 w-full bg-[#0A0A0A] pt-4 text-white">
      {/* Rounded Global Footer Card Container */}
      <div className="mx-auto max-w-7xl px-4 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6">
        <motion.footer
          initial={prefersReducedMotion ? false : { opacity: 0, y: 32 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={VIEWPORT_REPLAY}
          transition={
            prefersReducedMotion
              ? { duration: 0 }
              : { duration: 0.85, ease: EASE_LUXURY }
          }
          className="relative overflow-hidden rounded-[28px] border border-white/[0.08] bg-[#0D0D0F] px-6 pt-10 pb-8 sm:px-10 md:px-14 md:pt-14"
        >
          {/* Subtle Bottom-Edge Wave Ribbon (fades out before reaching text/links) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-44 overflow-hidden opacity-25"
          >
            <motion.svg
              viewBox="0 0 1440 200"
              preserveAspectRatio="none"
              animate={prefersReducedMotion ? undefined : { x: [0, -32, 0] }}
              transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
              className="absolute bottom-0 left-0 h-full w-[112%]"
              fill="none"
            >
              <path
                d="M0 112 C 260 66, 520 156, 820 106 C 1080 62, 1280 132, 1440 88"
                stroke="rgba(139, 0, 28, 0.22)"
                strokeWidth="1.25"
              />
              <path
                d="M0 142 C 310 100, 580 176, 880 128 C 1130 88, 1310 152, 1440 118"
                stroke="rgba(255, 255, 255, 0.06)"
                strokeWidth="1"
              />
              <path
                d="M0 168 C 280 136, 620 190, 940 150 C 1190 120, 1320 172, 1440 144"
                stroke="rgba(139, 0, 28, 0.22)"
                strokeWidth="1"
              />
            </motion.svg>
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-transparent via-[#0D0D0F]/40 to-[#0D0D0F]" />
          </div>

          {/* Top Row: Brand Column + 3 Navigation Columns */}
          <div className="relative z-10 grid grid-cols-1 gap-12 md:grid-cols-12 md:gap-8">
            <motion.div {...getColumnReveal(0)} className="md:col-span-5">
              <Link
                to="/"
                aria-label="ClauseFlow Home"
                className="inline-flex items-baseline gap-2 focus:outline-none"
              >
                <span className="font-['Instrument_Serif',serif] text-3xl leading-none font-normal tracking-[-0.02em] text-white">
                  ClauseFlow
                </span>
                <motion.span
                  aria-hidden="true"
                  animate={
                    prefersReducedMotion
                      ? undefined
                      : { scale: [1, 1.35, 1], opacity: [1, 0.5, 1] }
                  }
                  transition={{
                    duration: 2.6,
                    repeat: Infinity,
                    ease: 'easeInOut',
                  }}
                  className="h-2 w-2 rounded-full bg-[#8B001C] shadow-[0_0_10px_rgba(139,0,28,0.65)]"
                />
              </Link>

              <p className="mt-4 max-w-xs font-['Plus_Jakarta_Sans',sans-serif] text-sm leading-relaxed text-white/55">
                Clear contracts. Confident decisions.
              </p>

              <div className="mt-6 flex items-center gap-3">
                {socialItems.map(({ href, label, Icon, iconClass }) => (
                  <motion.a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={label}
                    whileHover={prefersReducedMotion ? undefined : { y: -3 }}
                    transition={{ duration: 0.22, ease: EASE_LUXURY }}
                    className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white/65 transition-colors duration-200 hover:border-[#8B001C] hover:bg-[#8B001C]/20 hover:text-white md:h-9 md:w-9"
                  >
                    <Icon className={iconClass} />
                  </motion.a>
                ))}
              </div>
            </motion.div>

            <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 md:col-span-7 lg:grid-cols-3">
              {FOOTER_COLUMNS.map((col, idx) => (
                <motion.div key={col.heading} {...getColumnReveal(idx + 1)}>
                  <h3 className="mb-4 font-['Plus_Jakarta_Sans',sans-serif] text-[11px] font-semibold uppercase tracking-[0.2em] text-white/90 md:mb-5">
                    {col.heading}
                  </h3>
                  <ul className="flex flex-col gap-1 md:gap-3">
                    {col.links.map((link) => (
                      <li key={link.label}>
                        {link.href ? (
                          <Link
                            to={link.href}
                            className={`group relative inline-flex min-h-[44px] items-center pb-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm text-white/55 transition-all duration-200 hover:text-white md:min-h-0 ${
                              prefersReducedMotion ? '' : 'hover:translate-x-1'
                            }`}
                          >
                            <span>{link.label}</span>
                            <span
                              aria-hidden="true"
                              className={`absolute inset-x-0 bottom-0 h-[1.5px] origin-left bg-[#8B001C] ${
                                prefersReducedMotion
                                  ? 'opacity-0 transition-opacity duration-150 group-hover:opacity-100'
                                  : 'scale-x-0 transition-transform duration-200 ease-out group-hover:scale-x-100'
                              }`}
                            />
                          </Link>
                        ) : (
                          <span className="inline-flex min-h-[36px] items-center font-['Plus_Jakarta_Sans',sans-serif] text-sm text-white/35 md:min-h-0">
                            {link.label}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Bottom Legal & Status Bar */}
          <div className="relative z-10 mt-14 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 sm:flex-row">
            <p className="font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/45">
              © 2026 ClauseFlow. All rights reserved.
            </p>

            <p className="font-['Plus_Jakarta_Sans',sans-serif] text-xs text-white/45">
              Made for clearer contracts.
            </p>
          </div>
        </motion.footer>
      </div>
    </div>
  )
}
