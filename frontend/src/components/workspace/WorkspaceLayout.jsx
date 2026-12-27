import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useOutlet } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  Activity,
  ArrowLeftRight,
  BarChart3,
  BellRing,
  BookOpenText,
  FileDiff,
  FileText,
  GitPullRequestArrow,
  History,
  Home,
  KeyRound,
  Layers,
  LogOut,
  Menu,
  MessageSquareText,
  Network,
  PenTool,
  ShieldAlert,
  ShieldCheck,
  Webhook,
  X,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { canAccessRoute } from '../../services/roles'
import { EASE_LUXURY, LUXURY_SPRING } from '../../lib/motion'
import { getPageSwitchVariants } from '../../lib/workspaceMotion'

const SIDEBAR_GROUPS = [
  {
    title: 'Contract Vault',
    links: [
      { label: 'ClauseVault', to: '/features/clausevault', icon: FileText, soon: false },
      { label: 'ClauseTree', to: '/features/hierarchy-tree', icon: Network, soon: false },
      { label: 'SnapTrail', to: '/features/version-snapshots', icon: Layers, soon: false },
    ],
  },
  {
    title: 'Contract Flow',
    links: [
      { label: 'FlowGate', to: '/features/flowgate', icon: GitPullRequestArrow, soon: false },
      { label: 'RenewRadar', to: '/features/renewradar', icon: BellRing, soon: false },
      { label: 'RoleKey', to: '/features/role-based-access', icon: KeyRound, soon: false },
    ],
  },
  {
    title: 'Contract Lens',
    links: [
      { label: 'RiskLens', to: '/features/risklens', icon: ShieldAlert, soon: false },
      { label: 'RuleGuard', to: '/features/ruleguard', icon: ShieldCheck, soon: false },
      { label: 'PlainSpeak', to: '/features/plainspeak', icon: BookOpenText, soon: false },
      { label: 'AskClause', to: '/features/askclause', icon: MessageSquareText, soon: false },
      { label: 'RedlineSync', to: '/features/redline-diff', icon: FileDiff, soon: false },
    ],
  },
  {
    title: 'Contract Bridge',
    links: [
      { label: 'SignFlow', to: '/features/e-signature', icon: PenTool, soon: false },
      { label: 'DealLink', to: '/features/crm-erp-sync', icon: ArrowLeftRight, soon: false },
      { label: 'HookPoint', to: '/features/rest-api-webhooks', icon: Webhook, soon: false },
    ],
  },
  {
    title: 'Contract Pulse',
    links: [
      { label: 'Contract Tailoring', to: '/features/pulsescore', icon: Activity, soon: false },
      { label: 'PulseBoard', to: '/features/portfolio-analytics', icon: BarChart3, soon: false },
      { label: 'TrustLog', to: '/features/audit-trail', icon: History, soon: false },
    ],
  },
]

function SidebarContent({
  pathname,
  role = 'Sales',
  onSignOut,
  onCloseMobile,
  showClose = false,
  pillLayoutId = 'workspace-sidebar-indicator',
  reduced = false,
}) {
  const isAdmin = String(role || '').trim().toUpperCase() === 'ADMIN'
  const visibleGroups = SIDEBAR_GROUPS
    .map((group) => ({
      ...group,
      links: group.links.filter((link) => {
        if (link.to === '/features/role-based-access' && !isAdmin) return false
        return canAccessRoute(role, link.to)
      }),
    }))
    .filter((group) => group.links.length > 0)
  const closeTimerRef = useRef(null)
  const [optimisticPath, setOptimisticPath] = useState(null)

  // Clear optimistic highlight once route pathname settles
  useEffect(() => {
    setOptimisticPath(null)
  }, [pathname])

  useEffect(() => () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
  }, [])

  const activePath = optimisticPath || pathname

  const handleNavClick = (targetPath) => {
    if (!onCloseMobile) return
    setOptimisticPath(targetPath)
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
    // Brief delay so the gliding active maroon pill is clearly visible before the drawer exits
    closeTimerRef.current = setTimeout(() => {
      onCloseMobile()
      closeTimerRef.current = null
    }, reduced ? 0 : 135)
  }

  const itemMotion = reduced
    ? {}
    : {
        whileHover: { x: 4 },
        whileTap: { scale: 0.98 },
        transition: LUXURY_SPRING,
      }

  const isHomeActive = activePath.startsWith('/dashboard')

  return (
    <div className="flex h-full flex-col bg-[#0A0A0A] px-5 py-7 text-white">
      {/* Brand Logo */}
      <div className="flex items-center justify-between px-2 pb-8">
        <Link
          to="/"
          aria-label="ClauseFlow Home"
          className="inline-flex items-center transition-opacity duration-200 hover:opacity-85"
        >
          <img
            src="/images/logo-dark.png"
            alt="ClauseFlow"
            className="block h-10 w-auto object-contain"
          />
        </Link>

        {showClose && (
          <motion.button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            whileTap={reduced ? undefined : { scale: 0.92 }}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-white/75 transition-colors hover:border-[#8B001C] hover:bg-[#8B001C] hover:text-white lg:h-9 lg:w-9"
          >
            <X size={17} strokeWidth={1.9} />
          </motion.button>
        )}
      </div>

      {/* Workspace Navigation Groups */}
      <nav
        aria-label="Workspace navigation"
        data-lenis-prevent
        className="flex flex-1 flex-col gap-6 overflow-y-auto"
      >
        <div>
          <motion.div {...itemMotion}>
            <Link
              to="/dashboard"
              onClick={() => handleNavClick('/dashboard')}
              aria-current={isHomeActive ? 'page' : undefined}
              className={`relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium transition-colors duration-300 ease-out ${
                isHomeActive
                  ? 'text-white'
                  : 'text-white/60 hover:bg-[#8B001C]/20 hover:text-white'
              }`}
            >
              {isHomeActive && (
                <motion.div
                  layoutId={pillLayoutId}
                  transition={LUXURY_SPRING}
                  className="pointer-events-none absolute inset-0 rounded-xl bg-[#8B001C] shadow-[0_8px_24px_-8px_rgba(139,0,28,0.65)]"
                />
              )}
              <Home
                size={18}
                strokeWidth={1.8}
                className={`relative z-10 shrink-0 ${
                  isHomeActive ? 'text-white' : 'text-white/55'
                }`}
              />
              <span className="relative z-10">Home</span>
            </Link>
          </motion.div>
        </div>

        {visibleGroups.map((group) => (
          <div key={group.title}>
            <p className="mb-2.5 px-3 font-['Plus_Jakarta_Sans',sans-serif] text-[10.5px] font-semibold uppercase tracking-[0.2em] text-white/35">
              {group.title}
            </p>
            <div className="flex flex-col gap-1.5">
              {group.links.map(({ label, to, icon: Icon, soon }) => {
                const isActive = activePath === to
                return (
                  <motion.div key={to} {...itemMotion}>
                    <Link
                      to={to}
                      onClick={() => handleNavClick(to)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`relative flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium transition-colors duration-300 ease-out ${
                        isActive
                          ? 'text-white'
                          : soon
                            ? 'text-white/45 hover:bg-white/[0.06] hover:text-white/80'
                            : 'text-white/60 hover:bg-[#8B001C]/20 hover:text-white'
                      }`}
                    >
                      {isActive && (
                        <motion.div
                          layoutId={pillLayoutId}
                          transition={LUXURY_SPRING}
                          className="pointer-events-none absolute inset-0 rounded-xl bg-[#8B001C] shadow-[0_8px_24px_-8px_rgba(139,0,28,0.65)]"
                        />
                      )}
                      <span className="relative z-10 flex items-center gap-3">
                        <Icon
                          size={18}
                          strokeWidth={1.8}
                          className={`shrink-0 ${
                            isActive ? 'text-white' : soon ? 'text-white/40' : 'text-white/55'
                          }`}
                        />
                        <span>{label}</span>
                      </span>
                      {soon && (
                        <span className="relative z-10 rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 font-['Plus_Jakarta_Sans',sans-serif] text-[9.5px] font-semibold uppercase tracking-[0.1em] text-white/55">
                          Soon
                        </span>
                      )}
                    </Link>
                  </motion.div>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Sign Out Button at Bottom */}
      <div className="border-t border-white/10 pt-4">
        <motion.button
          type="button"
          onClick={onSignOut}
          {...itemMotion}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-white/65 transition-colors duration-200 hover:bg-[#8B001C] hover:text-white"
        >
          <LogOut size={18} strokeWidth={1.8} className="shrink-0" />
          <span>Sign Out</span>
        </motion.button>
      </div>
    </div>
  )
}

export default function WorkspaceLayout({ children, isRouteReady = true }) {
  const location = useLocation()
  const navigate = useNavigate()
  const outlet = useOutlet()
  const prefersReducedMotion = useReducedMotion()
  const { user, logout } = useAuth()
  const activeRole = user?.role || 'Sales'
  const [mobileOpen, setMobileOpen] = useState(false)
  const mainScrollRef = useRef(null)
  const pageVariants = getPageSwitchVariants(prefersReducedMotion)

  useEffect(() => {
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTo({ top: 0, behavior: 'auto' })
    }
  }, [location.pathname])

  useEffect(() => {
    if (!mobileOpen) return
    const handleEsc = (event) => {
      if (event.key === 'Escape') setMobileOpen(false)
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [mobileOpen])

  const handleSignOut = () => {
    setMobileOpen(false)
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex min-h-screen overflow-x-clip bg-[#0A0A0A] text-white lg:h-screen lg:overflow-hidden print:block print:h-auto print:overflow-visible print:bg-white print:text-black">
      {/* Desktop Permanent Black Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 lg:block lg:h-full print:hidden">
        <SidebarContent
          pathname={location.pathname}
          role={activeRole}
          onSignOut={handleSignOut}
          pillLayoutId="desktopActiveNavPill"
          reduced={prefersReducedMotion}
        />
      </aside>

      {/* Mobile Slide-In Sidebar Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: EASE_LUXURY }}
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            />
            <motion.aside
              data-lenis-prevent
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={prefersReducedMotion ? { duration: 0.15 } : LUXURY_SPRING}
              className="relative z-10 h-full w-72 max-w-[82vw] overflow-y-auto bg-[#0A0A0A] shadow-2xl"
            >
              <SidebarContent
                pathname={location.pathname}
                role={activeRole}
                onSignOut={handleSignOut}
                onCloseMobile={() => setMobileOpen(false)}
                showClose
                pillLayoutId="mobileActiveNavPill"
                reduced={prefersReducedMotion}
              />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Right Column: Unified Scroll Container + Mobile Bar + Rounded White Main Card */}
      <div
        ref={mainScrollRef}
        data-lenis-prevent
        className="mx-auto flex w-full max-w-5xl min-w-0 flex-1 flex-col scroll-smooth px-4 py-6 pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-10 lg:h-full lg:max-w-none lg:overflow-y-auto lg:px-10 lg:py-10 print:h-auto print:overflow-visible print:p-0"
      >
        <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col lg:max-w-[1360px] print:max-w-none">
        {/* Mobile Header */}
        <div className="no-print mb-6 flex min-h-[48px] items-center justify-between px-1 lg:hidden print:hidden">
          <Link to="/" aria-label="ClauseFlow Home" className="inline-flex min-h-[44px] items-center">
            <img
              src="/images/logo-dark.png"
              alt="ClauseFlow"
              className="block h-9 w-auto object-contain"
            />
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] text-white transition-colors hover:border-[#8B001C] hover:bg-[#8B001C]"
          >
            <Menu size={19} strokeWidth={1.9} />
          </button>
        </div>

        {/* White Rounded Main Surface Card — standardized generous breathing room across all sizes */}
        <main className="flex-1 space-y-6 rounded-[28px] bg-white p-6 pb-10 text-[#141413] shadow-[0_24px_70px_rgba(0,0,0,0.45)] sm:space-y-8 sm:p-8 sm:pb-12 lg:p-10 lg:pb-12 print:rounded-none print:p-0 print:shadow-none">
          {outlet ? (
            isRouteReady ? (
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={location.pathname}
                  variants={pageVariants}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                >
                  {outlet}
                </motion.div>
              </AnimatePresence>
            ) : (
              <div className="min-h-[60vh]" aria-hidden="true" />
            )
          ) : (
            children
          )}
        </main>
        </div>
      </div>
    </div>
  )
}
