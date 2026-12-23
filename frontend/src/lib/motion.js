// ClauseFlow — Unified luxury motion system (Apple + Stripe + Material Design 3)

export const LUXURY_SPRING = {
  type: 'spring',
  stiffness: 120,
  damping: 24,
  mass: 0.9,
}

export const SCROLL_SPRING = {
  stiffness: 90,
  damping: 26,
  restDelta: 0.001,
}

export const EASE_LUXURY = [0.22, 1, 0.36, 1]

export const VIEWPORT_REPLAY = {
  once: false,
  amount: 0.2,
}

// Reusable Pattern 1 — Soft editorial entrance reveal
export const fadeUpReveal = {
  initial: { opacity: 0, y: 30 },
  whileInView: { opacity: 1, y: 0 },
  viewport: VIEWPORT_REPLAY,
  transition: { duration: 0.65, ease: EASE_LUXURY },
}

// Reusable Pattern 2 — Weighted tactile hover lift (zero bounce)
export const hoverLift = {
  rest: {
    y: 0,
    scale: 1,
    boxShadow: '0 0 0 rgba(139, 0, 28, 0)',
    transition: { duration: 0.3, ease: EASE_LUXURY },
  },
  hover: {
    y: -6,
    scale: 1.015,
    boxShadow: '0 18px 42px -12px rgba(139, 0, 28, 0.35)',
    transition: LUXURY_SPRING,
  },
}

// Shared aliases for existing imports
export const easeEditorial = EASE_LUXURY
export const pillSpring = LUXURY_SPRING

export const staggerContainer = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.08,
    },
  },
}
