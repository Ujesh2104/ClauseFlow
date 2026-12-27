import { useCallback, useEffect, useRef, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ReactLenis, useLenis } from 'lenis/react'
import { EASE_LUXURY } from './lib/motion'
import Preloader from './components/Preloader'
import RouteLoader from './components/RouteLoader'
import CustomCursor from './components/CustomCursor'
import Navbar from './components/Navbar'
import HeroSection from './components/HeroSection'
import InsightsCarousel from './components/InsightsCarousel'
import FeatureSpotlight from './components/FeatureSpotlight'
import CtaSection from './components/CtaSection'
import Footer from './components/Footer'
import AuthPage from './pages/AuthPage'
import RoleDashboardPage from './pages/RoleDashboardPage'
import FeaturePage from './pages/FeaturePage'
import { AuthProvider, useAuth } from './context/AuthContext'
import { getDashboardPathForRole, getSession } from './services/auth'
import { canAccessRoute } from './services/roles'
import AccessDeniedPage from './pages/AccessDeniedPage'
import ClauseVaultPage from './pages/ClauseVaultPage'
import ClauseTreePage from './pages/ClauseTreePage'
import SnapTrailPage from './pages/SnapTrailPage'
import FlowGatePage from './pages/FlowGatePage'
import RenewRadarPage from './pages/RenewRadarPage'
import RoleKeyPage from './pages/RoleKeyPage'
import RiskLensPage from './pages/RiskLensPage'
import RuleGuardPage from './pages/RuleGuardPage'
import PlainSpeakPage from './pages/PlainSpeakPage'
import AskClausePage from './pages/AskClausePage'
import RedlineSyncPage from './pages/RedlineSyncPage'
import SignFlowPage from './pages/SignFlowPage'
import DealLinkPage from './pages/DealLinkPage'
import HookPointPage from './pages/HookPointPage'
import PulseScorePage from './pages/PulseScorePage'
import PulseBoardPage from './pages/PulseBoardPage'
import TrustLogPage from './pages/TrustLogPage'
import WorkspaceLayout from './components/workspace/WorkspaceLayout'

const SHELL_PATHS = new Set([
  '/dashboard/admin',
  '/dashboard/legal',
  '/dashboard/sales',
  '/features/clausevault',
  '/features/hierarchy-tree',
  '/features/version-snapshots',
  '/features/flowgate',
  '/features/renewradar',
  '/features/role-based-access',
  '/features/risklens',
  '/features/ruleguard',
  '/features/plainspeak',
  '/features/askclause',
  '/features/redline-diff',
  '/features/e-signature',
  '/features/crm-erp-sync',
  '/features/rest-api-webhooks',
  '/features/pulsescore',
  '/features/portfolio-analytics',
  '/features/audit-trail',
])

function ProtectedRoute({ children }) {
  const location = useLocation()
  const { isAuthenticated } = useAuth()
  const hasValidSession = isAuthenticated && Boolean(getSession())
  if (!hasValidSession) {
    const returnTo = location.pathname + location.search
    return <Navigate to="/login" replace state={{ returnTo }} />
  }
  return children
}

function DashboardRedirect() {
  const { user, isAuthenticated } = useAuth()
  const activeSession = isAuthenticated ? getSession() : null
  if (!user || !activeSession) {
    return <Navigate to="/login" replace />
  }
  return <Navigate to={getDashboardPathForRole(activeSession.role)} replace />
}

function RoleProtectedDashboard({ requiredRole }) {
  const location = useLocation()
  const { user, isAuthenticated } = useAuth()
  const activeSession = isAuthenticated ? getSession() : null
  if (!user || !activeSession) {
    const returnTo = location.pathname + location.search
    return <Navigate to="/login" replace state={{ returnTo }} />
  }
  if (activeSession.role !== requiredRole) {
    return <Navigate to={getDashboardPathForRole(activeSession.role)} replace />
  }
  return <RoleDashboardPage role={requiredRole} />
}

function RoleRoute({ path, children }) {
  const { user, isAuthenticated } = useAuth()
  const activeSession = isAuthenticated ? getSession() : null
  if (!user || !activeSession) {
    return <Navigate to="/login" replace state={{ returnTo: path }} />
  }
  if (!canAccessRoute(activeSession.role, path)) {
    return <AccessDeniedPage role={activeSession.role} />
  }
  return children
}

function AdminOnlyRoute({ path, children }) {
  const { user, isAuthenticated } = useAuth()
  const activeSession = isAuthenticated ? getSession() : null
  if (!user || !activeSession) {
    return <Navigate to="/login" replace state={{ returnTo: path }} />
  }
  if (activeSession.role?.toUpperCase() !== 'ADMIN') {
    return <AccessDeniedPage role={activeSession.role} adminOnly />
  }
  return children
}

function LandingPage({ isReady }) {
  return (
    <div id="top" className="relative min-h-screen overflow-x-clip bg-canvas text-ink">
      <Navbar isReady={isReady} />
      <main>
        <HeroSection isReady={isReady} />
        <InsightsCarousel />
        <FeatureSpotlight />
        <CtaSection />
      </main>
      <Footer />
    </div>
  )
}

function PageFade({ children }) {
  const prefersReducedMotion = useReducedMotion()
  return (
    <motion.div
      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
      transition={{ duration: prefersReducedMotion ? 0.18 : 0.42, ease: EASE_LUXURY }}
    >
      {children}
    </motion.div>
  )
}

function RouteTransitionHost({ isLoading }) {
  const location = useLocation()
  const lenis = useLenis()
  const [displayedLocation, setDisplayedLocation] = useState(location)
  const [showRouteLoader, setShowRouteLoader] = useState(false)
  const [progressKey, setProgressKey] = useState(0)
  const loaderTimerRef = useRef(null)

  const pathnameChanged = location.pathname !== displayedLocation.pathname
  const isShellSwitchPending =
    pathnameChanged &&
    SHELL_PATHS.has(location.pathname) &&
    SHELL_PATHS.has(displayedLocation.pathname)
  const overlayVisible = !isLoading && (showRouteLoader || (pathnameChanged && !isShellSwitchPending))
  const isWorkspaceRoute = SHELL_PATHS.has(displayedLocation.pathname)
  const routeKey = isWorkspaceRoute ? 'workspace-shell' : displayedLocation.pathname
  const isRouteReady = !isLoading && !overlayVisible

  useEffect(() => {
    // Only show RouteLoader after first load when pathname actually changes (ignores hash-only changes)
    if (isLoading || location.pathname === displayedLocation.pathname) {
      if (location !== displayedLocation) {
        setDisplayedLocation(location)
      }
      return
    }

    // Keep persistent WorkspaceLayout visible when moving between ClauseVault and ClauseTree
    // so the sidebar active pill slides smoothly with layoutId and content cross-slides
    const isShellSwitch =
      SHELL_PATHS.has(location.pathname) && SHELL_PATHS.has(displayedLocation.pathname)
    if (isShellSwitch) {
      setDisplayedLocation(location)
      if (lenis) {
        lenis.scrollTo(0, { immediate: true })
      } else {
        window.scrollTo(0, 0)
      }
      return
    }

    if (loaderTimerRef.current) {
      clearTimeout(loaderTimerRef.current)
    }

    setShowRouteLoader(true)
    setProgressKey((prev) => prev + 1)

    // Swap route behind the opaque #0A0A0A overlay so the new page never flashes
    const swapFrame = requestAnimationFrame(() => {
      setDisplayedLocation(location)
      if (lenis) {
        lenis.scrollTo(0, { immediate: true })
      } else {
        window.scrollTo(0, 0)
      }
    })

    loaderTimerRef.current = setTimeout(() => {
      setShowRouteLoader(false)
      loaderTimerRef.current = null
    }, 900)

    return () => cancelAnimationFrame(swapFrame)
  }, [isLoading, location, displayedLocation, lenis])

  useEffect(() => {
    return () => {
      if (loaderTimerRef.current) {
        clearTimeout(loaderTimerRef.current)
      }
    }
  }, [])

  return (
    <>
      <AnimatePresence>
        {overlayVisible && <RouteLoader key="route-loader" progressKey={progressKey} />}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        <Routes location={displayedLocation} key={routeKey}>
          <Route
            path="/"
            element={
              <PageFade>
                <LandingPage isReady={!isLoading && !overlayVisible} />
              </PageFade>
            }
          />
          <Route
            element={
              <ProtectedRoute>
                <WorkspaceLayout isRouteReady={isRouteReady} />
              </ProtectedRoute>
            }
          >
            <Route
              path="/dashboard/admin"
              element={<RoleProtectedDashboard requiredRole="Admin" />}
            />
            <Route
              path="/dashboard/legal"
              element={<RoleProtectedDashboard requiredRole="Legal" />}
            />
            <Route
              path="/dashboard/sales"
              element={<RoleProtectedDashboard requiredRole="Sales" />}
            />
            <Route path="/features/clausevault" element={<RoleRoute path="/features/clausevault"><ClauseVaultPage /></RoleRoute>} />
            <Route path="/features/hierarchy-tree" element={<RoleRoute path="/features/hierarchy-tree"><ClauseTreePage /></RoleRoute>} />
            <Route path="/features/version-snapshots" element={<RoleRoute path="/features/version-snapshots"><SnapTrailPage /></RoleRoute>} />
            <Route path="/features/flowgate" element={<RoleRoute path="/features/flowgate"><FlowGatePage /></RoleRoute>} />
            <Route path="/features/renewradar" element={<RoleRoute path="/features/renewradar"><RenewRadarPage /></RoleRoute>} />
            <Route path="/features/role-based-access" element={<AdminOnlyRoute path="/features/role-based-access"><RoleKeyPage /></AdminOnlyRoute>} />
            <Route path="/features/risklens" element={<RoleRoute path="/features/risklens"><RiskLensPage /></RoleRoute>} />
            <Route path="/features/ruleguard" element={<RoleRoute path="/features/ruleguard"><RuleGuardPage /></RoleRoute>} />
            <Route path="/features/plainspeak" element={<RoleRoute path="/features/plainspeak"><PlainSpeakPage /></RoleRoute>} />
            <Route path="/features/askclause" element={<RoleRoute path="/features/askclause"><AskClausePage /></RoleRoute>} />
            <Route path="/features/redline-diff" element={<RoleRoute path="/features/redline-diff"><RedlineSyncPage /></RoleRoute>} />
            <Route path="/features/e-signature" element={<RoleRoute path="/features/e-signature"><SignFlowPage /></RoleRoute>} />
            <Route path="/features/crm-erp-sync" element={<RoleRoute path="/features/crm-erp-sync"><DealLinkPage /></RoleRoute>} />
            <Route path="/features/rest-api-webhooks" element={<RoleRoute path="/features/rest-api-webhooks"><HookPointPage /></RoleRoute>} />
            <Route path="/features/pulsescore" element={<RoleRoute path="/features/pulsescore"><PulseScorePage /></RoleRoute>} />
            <Route path="/features/contract-tailoring" element={<Navigate to="/features/pulsescore" replace />} />
            <Route path="/features/portfolio-analytics" element={<RoleRoute path="/features/portfolio-analytics"><PulseBoardPage /></RoleRoute>} />
            <Route path="/features/audit-trail" element={<RoleRoute path="/features/audit-trail"><TrustLogPage /></RoleRoute>} />
          </Route>
          <Route
            path="/features/:slug"
            element={
              <PageFade>
                <FeaturePage />
              </PageFade>
            }
          />
          <Route
            path="/auth"
            element={
              <PageFade>
                <AuthPage />
              </PageFade>
            }
          />
          <Route
            path="/login"
            element={
              <PageFade>
                <AuthPage initialMode="login" />
              </PageFade>
            }
          />
          <Route path="/register" element={<Navigate to="/auth?mode=register" replace />} />
          <Route path="/dashboard" element={<DashboardRedirect />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AnimatePresence>
    </>
  )
}

export default function App() {
  const [isLoading, setIsLoading] = useState(true)
  const handlePreloaderFinish = useCallback(() => setIsLoading(false), [])

  return (
    <AuthProvider>
      <CustomCursor />
      <ReactLenis root options={{ lerp: 0.08 }}>
        <BrowserRouter>
          <AnimatePresence>
            {isLoading && (
              <Preloader key="preloader" onFinish={handlePreloaderFinish} />
            )}
          </AnimatePresence>

          <RouteTransitionHost isLoading={isLoading} />
        </BrowserRouter>
      </ReactLenis>
    </AuthProvider>
  )
}
