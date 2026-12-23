import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BellRing,
  BookOpen,
  ChevronDown,
  FileCheck2,
  FileCode2,
  FileText,
  GitBranch,
  GitCompareArrows,
  History,
  Layers,
  Menu,
  MessageSquareText,
  Network,
  PenTool,
  Search,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'
import { FEATURE_GROUPS } from '../data/features'
import { EASE_LUXURY } from '../lib/motion'
import SmartSearchModal from './SmartSearchModal'

const FEATURE_ICONS = {
  clausevault: FileText,
  'hierarchy-tree': Network,
  'version-snapshots': Layers,
  flowgate: GitBranch,
  renewradar: BellRing,
  'role-based-access': Users,
  risklens: AlertTriangle,
  ruleguard: ShieldCheck,
  plainspeak: BookOpen,
  askclause: MessageSquareText,
  'redline-diff': GitCompareArrows,
  'e-signature': PenTool,
  'crm-erp-sync': FileCheck2,
  'rest-api-webhooks': FileCode2,
  pulsescore: Activity,
  'portfolio-analytics': BarChart3,
  'audit-trail': History,
}

export default function Navbar({ isReady = true }) {
  const [logoError, setLogoError] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [activeMenu, setActiveMenu] = useState(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [mobileExpanded, setMobileExpanded] = useState('Contract Lens')
  const [searchOpen, setSearchOpen] = useState(false)
  const closeTimeoutRef = useRef(null)
  const wrapperRef = useRef(null)
  const location = useLocation()

  const cancelClose = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current)
      closeTimeoutRef.current = null
    }
  }

  const openMenu = (key) => {
    cancelClose()
    setActiveMenu(key)
  }

  const scheduleClose = () => {
    cancelClose()
    closeTimeoutRef.current = setTimeout(() => {
      setActiveMenu(null)
    }, 120)
  }

  useEffect(() => () => cancelClose(), [])

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 24)
    handleScroll()
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  // Close desktop dropdown / mobile sheet on outside click
  useEffect(() => {
    if (!activeMenu && !mobileOpen) return
    const handleClickOutside = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setActiveMenu(null)
        setMobileOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [activeMenu, mobileOpen])

  // Close desktop dropdown / mobile sheet on Escape key
  useEffect(() => {
    if (!activeMenu && !mobileOpen) return
    const handleEsc = (event) => {
      if (event.key === 'Escape') {
        setActiveMenu(null)
        setMobileOpen(false)
      }
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [activeMenu, mobileOpen])

  // Global Ctrl+K / Cmd+K shortcut for Smart Search Modal
  useEffect(() => {
    const handleShortcut = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setActiveMenu(null)
        setMobileOpen(false)
        setSearchOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])

  const currentMenuObj = FEATURE_GROUPS.find((group) => group.key === activeMenu)

  const handleLogoClick = (event) => {
    setActiveMenu(null)
    setMobileOpen(false)
    if (location.pathname === '/') {
      event.preventDefault()
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  return (
    <>
      <header className="pointer-events-none absolute top-[max(1.25rem,env(safe-area-inset-top))] right-0 left-0 z-50 flex justify-center px-4 md:top-10">
        <motion.div
          ref={wrapperRef}
          onMouseEnter={cancelClose}
          onMouseLeave={scheduleClose}
          initial={{ opacity: 0, y: -18 }}
          animate={isReady ? { opacity: 1, y: 0 } : { opacity: 0, y: -18 }}
          transition={{ duration: 0.6, delay: 0.15, ease: EASE_LUXURY }}
          className="pointer-events-auto relative w-full max-w-[940px] xl:max-w-[1040px]"
        >
          {/* Main Floating Pill Bar — Sleek Narrow Translucent White */}
          <div
            className={`relative flex items-center justify-between rounded-full border border-black/10 bg-white/95 px-3 py-2 backdrop-blur-md transition-shadow duration-300 min-[400px]:px-4 min-[400px]:py-2.5 sm:px-5 ${
              scrolled
                ? 'shadow-[0_14px_40px_rgba(0,0,0,0.28)]'
                : 'shadow-[0_8px_30px_rgba(0,0,0,0.18)]'
            }`}
          >
            {/* Mobile Left: Menu Toggle (hidden on desktop xl+) */}
            <button
              type="button"
              onClick={() => {
                setActiveMenu(null)
                setMobileOpen((prev) => !prev)
              }}
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F4F4F5] text-[#141414] transition-colors duration-200 hover:bg-[#E4E4E7] xl:hidden"
            >
              {mobileOpen ? <X size={18} strokeWidth={1.9} /> : <Menu size={18} strokeWidth={1.9} />}
            </button>

            {/* Logo: Centered absolutely on small screens, left-aligned on desktop xl+ */}
            <Link
              to="/"
              onClick={handleLogoClick}
              aria-label="ClauseFlow Home"
              className="absolute top-1/2 left-1/2 z-10 flex shrink-0 -translate-x-1/2 -translate-y-1/2 items-center transition-opacity duration-200 hover:opacity-85 xl:static xl:translate-x-0 xl:translate-y-0"
            >
              {!logoError ? (
                <img
                  src="/images/logo.png"
                  alt="ClauseFlow"
                  onError={() => setLogoError(true)}
                  className="block h-7 w-auto object-contain min-[400px]:h-8 sm:h-9"
                />
              ) : (
                <span className="font-display text-[15px] font-extrabold tracking-tight text-[#141414] min-[400px]:text-base sm:text-lg">
                  Clause<span className="text-[#8B001C]">Flow</span>
                </span>
              )}
            </Link>

            {/* Center: Desktop Navigation Links with Full Names & Short Centered Underline */}
            <nav aria-label="Primary" className="hidden items-center gap-3.5 xl:flex xl:gap-5">
              {FEATURE_GROUPS.map((group) => {
                const isOpen = activeMenu === group.key
                return (
                  <button
                    key={group.key}
                    type="button"
                    onMouseEnter={() => openMenu(group.key)}
                    onClick={() => {
                      cancelClose()
                      setActiveMenu((prev) => (prev === group.key ? null : group.key))
                    }}
                    aria-expanded={isOpen}
                    className={`group relative inline-flex shrink-0 items-center gap-1 whitespace-nowrap py-2 font-display text-[12.5px] font-medium transition-colors duration-300 xl:text-[13px] ${
                      isOpen ? 'text-[#8B001C]' : 'text-[#141414] hover:text-[#8B001C]'
                    }`}
                  >
                    <span className="relative inline-block whitespace-nowrap">
                      {group.title}
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute left-1/2 -bottom-1 h-[2px] w-[70%] -translate-x-1/2 origin-center rounded-full bg-[#8B001C] will-change-transform ${
                          isOpen ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                        }`}
                        style={{
                          transition: 'transform 450ms cubic-bezier(0.25, 1, 0.5, 1)',
                        }}
                      />
                    </span>
                    <ChevronDown
                      size={13}
                      strokeWidth={2}
                      className={`transition-transform duration-300 ease-out ${
                        isOpen ? 'rotate-180 text-[#8B001C]' : 'text-[#141414]/60'
                      }`}
                    />
                  </button>
                )
              })}
            </nav>

            {/* Right: Search Icon Button + Deep Maroon Sign In Pill */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => {
                  setActiveMenu(null)
                  setMobileOpen(false)
                  setSearchOpen(true)
                }}
                aria-label="Open smart search (Ctrl+K)"
                title="Search contracts (Ctrl+K)"
                className="hidden h-11 w-11 items-center justify-center rounded-full bg-[#F4F4F5] text-[#141414] transition-colors duration-200 hover:bg-[#E4E4E7] min-[400px]:inline-flex xl:h-9 xl:w-9"
              >
                <Search size={16} strokeWidth={1.9} />
              </button>

              <Link
                to="/auth"
                className="inline-flex min-h-[44px] items-center justify-center whitespace-nowrap rounded-full bg-[#8B001C] px-3 py-1.5 font-display text-xs font-semibold text-white transition-colors duration-200 hover:bg-[#B80025] min-[400px]:px-4 min-[400px]:py-2 min-[400px]:text-[13px] sm:px-5 sm:text-sm xl:min-h-0"
              >
                Sign In
              </Link>
            </div>
          </div>

          {/* Desktop Hover Mega-Menu Dropdown (Pinned + Persistent + Invisible Hover Bridge) */}
          <AnimatePresence>
            {currentMenuObj && (
              <motion.div
                key="mega-menu-panel"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: EASE_LUXURY }}
                className="absolute top-full right-0 left-0 hidden pt-3 xl:block"
              >
                <div className="min-h-[190px] overflow-hidden rounded-3xl border border-black/10 bg-white/[0.98] p-6 shadow-2xl backdrop-blur-xl">
                  <motion.div
                    key={currentMenuObj.key}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.16, ease: EASE_LUXURY }}
                  >
                    <div className="mb-4 flex items-center justify-between border-b border-black/10 pb-3">
                      <div className="flex items-center gap-2.5">
                        <span className="h-2 w-2 rounded-full bg-[#8B001C]" />
                        <span className="font-display text-sm font-semibold text-[#141414]">
                          {currentMenuObj.title}
                        </span>
                        <span className="text-xs text-[#525252]">— {currentMenuObj.tagline}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      {currentMenuObj.items.map((feature) => {
                        const Icon = FEATURE_ICONS[feature.slug] || FileText
                        return (
                          <Link
                            key={feature.slug}
                            to={`/features/${feature.slug}`}
                            onClick={() => setActiveMenu(null)}
                            className="group flex items-start gap-3.5 rounded-2xl border border-transparent bg-[#FAF7F7] p-4 transition-all duration-200 hover:border-[#8B001C]/25 hover:bg-white hover:shadow-[0_10px_28px_rgba(139,0,28,0.08)]"
                          >
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-black/5 bg-white text-[#8B001C] shadow-sm transition-colors duration-200 group-hover:border-[#8B001C] group-hover:bg-[#8B001C] group-hover:text-white">
                              <Icon size={18} strokeWidth={1.8} />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <p className="truncate font-display text-sm font-semibold text-[#141414]">
                                  {feature.name}
                                </p>
                                {feature.status === 'soon' && (
                                  <span className="shrink-0 rounded-full bg-[#8B001C]/10 px-2 py-0.5 font-display text-[10px] font-semibold uppercase tracking-[0.06em] text-[#8B001C]">
                                    Soon
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-xs leading-relaxed text-[#525252]">
                                {feature.description}
                              </p>
                            </div>
                          </Link>
                        )
                      })}
                    </div>
                  </motion.div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Responsive Mobile Dropdown Sheet (Scrollable Accordion + Sticky Sign In) */}
          <AnimatePresence>
            {mobileOpen && (
              <motion.div
                key="mobile-sheet"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: EASE_LUXURY }}
                className="absolute top-full right-0 left-0 pt-3 xl:hidden"
              >
                <nav
                  aria-label="Mobile"
                  className="flex max-h-[calc(100dvh-7rem)] flex-col rounded-3xl border border-black/10 bg-white/[0.98] p-4 shadow-2xl backdrop-blur-xl"
                >
                  <div
                    data-lenis-prevent
                    className="flex-1 overflow-y-auto overscroll-contain pr-0.5"
                  >
                    <div className="flex flex-col divide-y divide-black/10">
                      {FEATURE_GROUPS.map((group) => {
                        const isExpanded = mobileExpanded === group.key
                        return (
                          <div key={group.key} className="py-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setMobileExpanded((prev) => (prev === group.key ? null : group.key))
                              }
                              aria-expanded={isExpanded}
                              className={`flex min-h-[44px] w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left font-display text-sm font-semibold transition-colors hover:bg-[#FAF7F7] ${
                                isExpanded ? 'text-[#8B001C]' : 'text-[#141414]'
                              }`}
                            >
                              <span className="flex items-center gap-2">
                                {isExpanded && (
                                  <span className="h-1.5 w-1.5 rounded-full bg-[#8B001C]" />
                                )}
                                <span>{group.key}</span>
                              </span>
                              <ChevronDown
                                size={15}
                                className={`transition-transform duration-200 ${
                                  isExpanded ? 'rotate-180 text-[#8B001C]' : 'text-[#141414]/60'
                                }`}
                              />
                            </button>

                            <AnimatePresence initial={false}>
                              {isExpanded && (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: 'auto', opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  transition={{ duration: 0.24, ease: EASE_LUXURY }}
                                  className="overflow-hidden"
                                >
                                  <div className="mt-1 flex flex-col gap-1.5 px-2 pb-2">
                                    {group.items.map((feature) => {
                                      const Icon = FEATURE_ICONS[feature.slug] || FileText
                                      return (
                                        <Link
                                          key={feature.slug}
                                          to={`/features/${feature.slug}`}
                                          onClick={() => setMobileOpen(false)}
                                          className="flex items-start gap-3 rounded-xl bg-[#FAF7F7] p-3 transition-colors hover:bg-[#F5E6EA]/60"
                                        >
                                          <Icon
                                            size={16}
                                            strokeWidth={1.8}
                                            className="mt-0.5 shrink-0 text-[#8B001C]"
                                          />
                                          <div className="min-w-0 flex-1">
                                            <div className="flex items-center justify-between gap-2">
                                              <p className="font-display text-xs font-semibold text-[#141414]">
                                                {feature.name}
                                              </p>
                                              {feature.status === 'soon' && (
                                                <span className="shrink-0 rounded-full bg-[#8B001C]/10 px-2 py-0.5 font-display text-[9px] font-semibold uppercase tracking-[0.06em] text-[#8B001C]">
                                                  Soon
                                                </span>
                                              )}
                                            </div>
                                            <p className="mt-0.5 text-xs leading-snug text-[#525252]">
                                              {feature.description}
                                            </p>
                                          </div>
                                        </Link>
                                      )
                                    })}
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  {/* Always reachable Sign In pill at bottom of mobile menu */}
                  <div className="mt-3 shrink-0 border-t border-black/10 pt-3">
                    <Link
                      to="/auth"
                      onClick={() => setMobileOpen(false)}
                      className="flex min-h-[44px] w-full items-center justify-center rounded-full bg-[#8B001C] px-5 py-2.5 font-display text-sm font-semibold text-white transition-colors hover:bg-[#B80025]"
                    >
                      Sign In
                    </Link>
                  </div>
                </nav>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </header>

      <SmartSearchModal isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  )
}
