import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ArrowLeft, X } from 'lucide-react'
import Footer from '../components/Footer'
import DemoSimulationModal from '../components/DemoSimulationModal'
import { LoginForm, RegisterForm } from '../components/AuthForms'
import { useAuth } from '../context/AuthContext'
import { getDashboardPathForRole } from '../services/auth'
import { EASE_LUXURY } from '../lib/motion'

// Arc easing: ease-out going UP to apex, ease-in falling DOWN to landing
const ARC_EASINGS = [
  [0.16, 1, 0.3, 1],
  [0.55, 0, 0.85, 0.35],
]

function getInitialView(searchParams, initialMode) {
  if (initialMode === 'login' || initialMode === 'register') return initialMode
  const mode = searchParams.get('mode')
  return mode === 'login' || mode === 'register' ? mode : 'basket'
}

function getSafeReturnTo(searchParams, stateReturnTo) {
  const target = searchParams.get('returnTo') || stateReturnTo
  if (typeof target === 'string' && target.startsWith('/') && !target.startsWith('//')) {
    return target
  }
  return null
}

export default function AuthPage({ initialMode = null }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const { syncSession, resetDemoData } = useAuth()
  const prefersReducedMotion = useReducedMotion()

  const initialView = getInitialView(searchParams, initialMode)
  const returnTo = getSafeReturnTo(searchParams, location.state?.returnTo)

  // Single view state: 'basket' | 'login' | 'register'
  const [view, setView] = useState(initialView)
  const [demoModalOpen, setDemoModalOpen] = useState(false)
  const [prefillCredentials, setPrefillCredentials] = useState(null)
  const [motionType, setMotionType] = useState('jump') // 'jump' | 'slide' | 'close'
  const [showRegistered, setShowRegistered] = useState(false)
  const [cardLandingSquash, setCardLandingSquash] = useState(false)
  const [isAnimating, setIsAnimating] = useState(false)
  const [hasInteracted, setHasInteracted] = useState(false)
  const [isShortScreen, setIsShortScreen] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(max-height: 700px), (max-width: 639px)').matches
      : false
  )

  useEffect(() => {
    const mq = window.matchMedia('(max-height: 700px), (max-width: 639px)')
    const handleChange = (event) => setIsShortScreen(event.matches)
    setIsShortScreen(mq.matches)
    mq.addEventListener('change', handleChange)
    return () => mq.removeEventListener('change', handleChange)
  }, [])

  const timersRef = useRef([])
  const clearTimers = () => {
    timersRef.current.forEach((id) => clearTimeout(id))
    timersRef.current = []
  }
  const schedule = (fn, ms) => {
    const id = setTimeout(fn, ms)
    timersRef.current.push(id)
  }

  useEffect(() => () => clearTimers(), [])

  const triggerLandingSquash = (delayMs) => {
    schedule(() => setCardLandingSquash(true), delayMs)
    schedule(() => setCardLandingSquash(false), delayMs + 220)
  }

  // JUMP OUT from basket (basket exits with squash -> card arcs in -> landing squash)
  const handleOpen = (mode, prefill = null) => {
    if (isAnimating || view !== 'basket') return
    clearTimers()
    setHasInteracted(true)
    setIsAnimating(true)
    setShowRegistered(false)
    setCardLandingSquash(false)
    setPrefillCredentials(prefill)
    setMotionType('jump')
    setView(mode)

    if (prefersReducedMotion) {
      schedule(() => setIsAnimating(false), 260)
      return
    }

    // Basket exit (~260ms) + card arc (~720ms) -> landing squash
    triggerLandingSquash(960)
    schedule(() => {
      setIsAnimating(false)
    }, 1220)
  }

  // SWITCH FORMS: clean horizontal right slide both directions (no jump, scale, or rotate)
  const handleSwitch = (nextMode, registeredBanner = false) => {
    if (isAnimating || view === 'basket' || nextMode === view) return
    clearTimers()
    setHasInteracted(true)
    setIsAnimating(true)
    setCardLandingSquash(false)
    setMotionType('slide')
    setShowRegistered(registeredBanner)
    if (nextMode !== 'login') setPrefillCredentials(null)
    setView(nextMode)

    if (prefersReducedMotion) {
      schedule(() => setIsAnimating(false), 260)
      return
    }

    schedule(() => {
      setIsAnimating(false)
    }, 950)
  }

  // CLOSE ("×"): set view to 'basket' only — AnimatePresence mode="wait" guarantees
  // the card shrinks out completely (0.35s) before the basket mounts & fades in (0.25s)
  const handleClose = () => {
    if (isAnimating || view === 'basket') return
    clearTimers()
    setHasInteracted(true)
    setIsAnimating(true)
    setCardLandingSquash(false)
    setMotionType('close')
    setPrefillCredentials(null)
    setView('basket')

    if (prefersReducedMotion) {
      schedule(() => {
        setShowRegistered(false)
        setIsAnimating(false)
      }, 280)
      return
    }

    // 350ms card shrink exit + 250ms basket fade-in = 600ms
    schedule(() => {
      setShowRegistered(false)
      setIsAnimating(false)
    }, 640)
  }

  const handleSelectDemoAccount = (account) => {
    const nextPrefill = {
      email: account.email,
      password: account.password,
      role: account.role,
      nonce: Date.now(),
    }
    setDemoModalOpen(false)
    setPrefillCredentials(nextPrefill)
    setShowRegistered(false)

    if (view === 'basket') {
      handleOpen('login', nextPrefill)
    } else if (view !== 'login') {
      clearTimers()
      setHasInteracted(true)
      setIsAnimating(false)
      setMotionType('slide')
      setView('login')
    }
  }

  const basketVariants = prefersReducedMotion
    ? {
        initial: { opacity: 0 },
        animate: { opacity: 1, transition: { duration: 0.22 } },
        exit: { opacity: 0, transition: { duration: 0.2 } },
      }
    : {
        initial: { scale: 0.95, opacity: 0 },
        animate: {
          scale: 1,
          opacity: 1,
          transition: { duration: 0.25, ease: EASE_LUXURY },
        },
        exit: {
          opacity: 0,
          scale: 0.94,
          scaleY: [1, 0.92, 1],
          transition: {
            opacity: { duration: 0.24, ease: EASE_LUXURY },
            scale: { duration: 0.24, ease: EASE_LUXURY },
            scaleY: { duration: 0.22, times: [0, 0.5, 1], ease: 'easeInOut' },
          },
        },
      }

  const cardVariants = prefersReducedMotion
    ? {
        initial: { opacity: 0 },
        animate: { opacity: 1, transition: { duration: 0.22 } },
        exit: { opacity: 0, transition: { duration: 0.2 } },
      }
    : {
        initial: (type) =>
          type === 'slide'
            ? { x: '-120%', y: 0, scale: 1, rotate: 0, opacity: 0 }
            : { x: 0, y: isShortScreen ? 72 : 180, scale: isShortScreen ? 0.72 : 0.25, rotate: 0, opacity: 0 },
        animate: (type) =>
          type === 'slide'
            ? {
                x: 0,
                y: 0,
                scale: 1,
                rotate: 0,
                opacity: 1,
                transition: { duration: 0.45, ease: EASE_LUXURY },
              }
            : {
                y: isShortScreen ? [72, -18, 0] : [180, -70, 0],
                scale: isShortScreen ? [0.72, 1.02, 1] : [0.25, 1.03, 1],
                opacity: [0, 1, 1],
                x: 0,
                rotate: 0,
                transition: {
                  duration: isShortScreen ? 0.55 : 0.72,
                  times: [0, 0.65, 1],
                  ease: ARC_EASINGS,
                  opacity: { duration: 0.18, times: [0, 1] },
                },
              },
        exit: (type) =>
          type === 'slide'
            ? {
                x: '120%',
                y: 0,
                scale: 1,
                rotate: 0,
                opacity: 0,
                transition: { duration: 0.45, ease: EASE_LUXURY },
              }
            : {
                scale: 0.25,
                y: 40,
                x: 0,
                rotate: 0,
                opacity: 0,
                transition: { duration: 0.35, ease: EASE_LUXURY },
              },
      }

  return (
    <div className="flex min-h-[100dvh] flex-col overflow-x-clip bg-[#0A0A0A] text-white">
      {/* Auth Stage — min-h-[100dvh] so Footer stays below the first screen & keyboard scrolls cleanly */}
      <section className="relative flex min-h-[100dvh] w-full flex-col items-center justify-center px-4 pt-[max(4.75rem,env(safe-area-inset-top))] pb-[max(2.5rem,env(safe-area-inset-bottom))] sm:py-20 [@media(max-height:640px)]:justify-start">
        {/* Back to Home (Top-Left) */}
        <Link
          to="/"
          className="absolute top-[max(1rem,env(safe-area-inset-top))] left-4 z-40 inline-flex min-h-[44px] items-center gap-1.5 px-1 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-medium text-white/65 transition-colors duration-200 hover:text-white sm:top-8 sm:left-8 sm:min-h-0 sm:px-0"
        >
          <ArrowLeft size={15} strokeWidth={1.8} />
          <span>Back to home</span>
        </Link>

        {/* Soft Ambient Maroon Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 h-[min(460px,90vw)] w-[min(460px,90vw)] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#8B001C]/[0.16] blur-[130px]"
        />

        {/* ONE AnimatePresence mode="wait" for basket, login, and register — zero overlap */}
        <div className="relative z-10 my-auto flex min-h-[220px] w-full max-w-[440px] items-center justify-center">
          <AnimatePresence mode="wait" custom={motionType}>
            {view === 'basket' ? (
              <motion.div
                key="basket"
                variants={basketVariants}
                initial={hasInteracted ? 'initial' : false}
                animate="animate"
                exit="exit"
                style={{ transformOrigin: 'center bottom' }}
                className="w-full max-w-[420px] rounded-[28px] border border-white/10 bg-[#141416] p-6 shadow-[0_28px_70px_-20px_rgba(0,0,0,0.9)] will-change-transform sm:p-8"
              >
                <div className="flex justify-center">
                  <img
                    src="/images/logo-dark.png"
                    alt="ClauseFlow"
                    className="block h-12 w-auto object-contain sm:h-14"
                  />
                </div>

                <div className="mt-7 flex flex-col gap-3 sm:mt-8 sm:flex-row">
                  <button
                    type="button"
                    disabled={isAnimating}
                    onClick={() => handleOpen('login')}
                    className="min-h-[46px] flex-1 rounded-full bg-[#8B001C] py-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white transition-colors duration-200 hover:bg-white hover:text-[#0A0A0A] disabled:pointer-events-none disabled:opacity-60"
                  >
                    Login
                  </button>
                  <button
                    type="button"
                    disabled={isAnimating}
                    onClick={() => handleOpen('register')}
                    className="min-h-[46px] flex-1 rounded-full border border-white/20 bg-transparent py-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white transition-colors duration-200 hover:border-white hover:bg-white hover:text-[#0A0A0A] disabled:pointer-events-none disabled:opacity-60"
                  >
                    Register
                  </button>
                </div>

                <div className="flex justify-center">
                  <button
                    type="button"
                    disabled={isAnimating}
                    onClick={() => setDemoModalOpen(true)}
                    className="mt-8 min-h-[46px] w-auto max-w-full rounded-full bg-[#8B001C] px-8 py-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white transition-colors duration-200 hover:bg-[#A30021] disabled:pointer-events-none disabled:opacity-60"
                  >
                    Click for Demo Simulation
                  </button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key={view}
                custom={motionType}
                variants={cardVariants}
                initial={hasInteracted ? 'initial' : false}
                animate="animate"
                exit="exit"
                style={{ transformOrigin: 'center center' }}
                className="relative z-20 w-full will-change-transform"
              >
                {/* Landing Squash Wrapper (used only on jump-out from basket) */}
                <motion.div
                  animate={
                    cardLandingSquash && !prefersReducedMotion
                      ? { scaleY: [1, 0.97, 1] }
                      : { scaleY: 1 }
                  }
                  transition={{ duration: 0.22, ease: EASE_LUXURY }}
                  style={{ transformOrigin: 'center bottom' }}
                  className="relative w-full rounded-[28px] border border-white/10 bg-[#0E0E10] p-5 shadow-[0_32px_90px_-20px_rgba(0,0,0,0.88),0_0_80px_-24px_rgba(139,0,28,0.28)] sm:p-9"
                >
                  <button
                    type="button"
                    onClick={handleClose}
                    disabled={isAnimating}
                    aria-label="Close card"
                    className="absolute top-3.5 right-3.5 flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-white/65 transition-colors duration-200 hover:border-[#8B001C] hover:bg-[#8B001C]/20 hover:text-white disabled:pointer-events-none disabled:opacity-50 sm:top-5 sm:right-5 sm:h-9 sm:w-9"
                  >
                    <X size={17} strokeWidth={1.9} />
                  </button>

                  {view === 'login' ? (
                    <LoginForm
                      key={location.key}
                      showRegistered={showRegistered}
                      prefillCredentials={prefillCredentials}
                      onSwitchToRegister={() => handleSwitch('register', false)}
                      onLoginSuccess={(session) => {
                        syncSession()
                        const roleHome = getDashboardPathForRole(session?.role)
                        const destination =
                          returnTo && !returnTo.startsWith('/dashboard') ? returnTo : roleHome
                        navigate(destination, { replace: true })
                      }}
                    />
                  ) : (
                    <RegisterForm
                      onSwitchToLogin={() => handleSwitch('login', false)}
                      onRegisteredSuccess={() => handleSwitch('login', true)}
                    />
                  )}
                </motion.div>

                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => setDemoModalOpen(true)}
                    className="mt-8 min-h-[46px] w-auto max-w-full rounded-full bg-[#8B001C] px-8 py-3 font-['Plus_Jakarta_Sans',sans-serif] text-sm font-semibold text-white transition-colors duration-200 hover:bg-[#A30021]"
                  >
                    Click for Demo Simulation
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

      {/* Global Footer Starts Below First Screen */}
      <Footer />

      <DemoSimulationModal
        isOpen={demoModalOpen}
        onClose={() => setDemoModalOpen(false)}
        onSelectAccount={handleSelectDemoAccount}
        onResetDemoData={async () => {
          await resetDemoData()
          setPrefillCredentials(null)
        }}
      />
    </div>
  )
}
