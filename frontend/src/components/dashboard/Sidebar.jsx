import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertTriangle,
  FileText,
  GitCompareArrows,
  LayoutDashboard,
  LogOut,
  Settings,
  X,
} from 'lucide-react'
import { EASE_LUXURY, LUXURY_SPRING } from '../../lib/motion'

export const NAV_SECTIONS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'contracts', label: 'Contracts', icon: FileText },
  { id: 'redlines', label: 'AI Redlines', icon: GitCompareArrows },
  { id: 'radar', label: 'Risk Radar', icon: AlertTriangle },
  { id: 'settings', label: 'Settings', icon: Settings },
]

function SidebarBody({ activeTab, onSelectTab, onSignOut, onCloseMobile, showClose = false }) {
  return (
    <div className="flex h-full flex-col bg-[#0D0D0F] px-4 py-6">
      {/* Brand Logo (links to "/") */}
      <div className="flex items-center justify-between px-2 pb-7">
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
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white/70 transition-colors hover:border-[#8B001C] hover:text-white"
          >
            <X size={17} strokeWidth={1.9} />
          </button>
        )}
      </div>

      {/* Navigation Links with layoutId Active Indicator */}
      <nav aria-label="Dashboard navigation" className="flex flex-1 flex-col gap-1.5">
        {NAV_SECTIONS.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                onSelectTab(id)
                onCloseMobile?.()
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-left font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium transition-colors duration-200 ${
                isActive ? 'text-white' : 'text-white/55 hover:bg-white/[0.04] hover:text-white'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="dashboard-sidebar-indicator"
                  transition={LUXURY_SPRING}
                  className="pointer-events-none absolute inset-0 rounded-xl border border-[#8B001C]/45 bg-[#8B001C]/20"
                />
              )}
              <Icon
                size={18}
                strokeWidth={1.8}
                className={`relative z-10 shrink-0 ${isActive ? 'text-white' : 'text-white/50'}`}
              />
              <span className="relative z-10">{label}</span>
            </button>
          )
        })}
      </nav>

      {/* Sign Out Button at Bottom */}
      <div className="border-t border-white/10 pt-4">
        <button
          type="button"
          onClick={onSignOut}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-white/60 transition-colors duration-200 hover:bg-[#8B001C]/15 hover:text-white"
        >
          <LogOut size={18} strokeWidth={1.8} className="shrink-0" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  )
}

export default function Sidebar({
  activeTab,
  onSelectTab,
  onSignOut,
  mobileOpen,
  onCloseMobile,
}) {
  useEffect(() => {
    if (!mobileOpen) return
    const handleKey = (event) => {
      if (event.key === 'Escape') onCloseMobile()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [mobileOpen, onCloseMobile])

  return (
    <>
      {/* Desktop Permanent Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-white/10 bg-[#0D0D0F] lg:sticky lg:top-0 lg:block lg:h-screen">
        <SidebarBody
          activeTab={activeTab}
          onSelectTab={onSelectTab}
          onSignOut={onSignOut}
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
              onClick={onCloseMobile}
              className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            />
            <motion.aside
              data-lenis-prevent
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.3, ease: EASE_LUXURY }}
              className="relative z-10 h-full w-72 max-w-[82vw] overflow-y-auto border-r border-white/10 bg-[#0D0D0F] shadow-2xl"
            >
              <SidebarBody
                activeTab={activeTab}
                onSelectTab={onSelectTab}
                onSignOut={onSignOut}
                onCloseMobile={onCloseMobile}
                showClose
              />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  )
}
