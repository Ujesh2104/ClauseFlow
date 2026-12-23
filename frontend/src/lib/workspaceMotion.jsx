import { useEffect, useState } from 'react'
import { EASE_LUXURY, LUXURY_SPRING } from './motion'

// Shared button hover glow class (paired with Framer Motion y: -3 / scale: 0.97)
export const MAROON_GLOW_HOVER =
  'transition-shadow duration-200 hover:shadow-[0_14px_30px_-10px_rgba(139,0,28,0.55)]'

// Stagger container for sequential page-load entrances (0.06s apart)
export const workspaceStagger = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.06,
      delayChildren: 0.02,
    },
  },
}

// Item entrance variant: crisp fade + y 16 -> 0 (LUXURY_SPRING), or simple fade for reduced motion
export function getEntranceVariants(reduced = false) {
  if (reduced) {
    return {
      hidden: { opacity: 0 },
      show: {
        opacity: 1,
        transition: { duration: 0.2 },
      },
    }
  }
  return {
    hidden: { opacity: 0, y: 16 },
    show: {
      opacity: 1,
      y: 0,
      transition: LUXURY_SPRING,
    },
  }
}

// Page-switch variant: zero-flash subtle glide down into place
export function getPageSwitchVariants(reduced = false) {
  if (reduced) {
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: { duration: 0.18 } },
      exit: { opacity: 0, transition: { duration: 0.12 } },
    }
  }
  return {
    initial: { opacity: 0, y: 14 },
    animate: {
      opacity: 1,
      y: 0,
      transition: LUXURY_SPRING,
    },
    exit: {
      opacity: 0,
      y: -8,
      transition: { duration: 0.16, ease: EASE_LUXURY },
    },
  }
}

// Button motion props: lift 3px on hover, scale 0.97 on tap
export function getButtonMotion(reduced = false) {
  if (reduced) {
    return {}
  }
  return {
    whileHover: { y: -3 },
    whileTap: { scale: 0.97 },
    transition: { duration: 0.2, ease: EASE_LUXURY },
  }
}

// Continuous card float (y 0 -> -10, 4s, staggered)
export function getCardFloatProps(index = 0, reduced = false) {
  if (reduced) {
    return {
      animate: { y: 0 },
      transition: { duration: 0 },
    }
  }
  return {
    animate: { y: [0, -10, 0] },
    transition: {
      duration: 4,
      delay: index * 0.35,
      repeat: Infinity,
      ease: 'easeInOut',
    },
  }
}

// Inner card hover lift, subtle scale, and crisp tap feedback (works on desktop & mobile)
export function getCardTiltProps(index = 0, reduced = false) {
  if (reduced) return {}
  return {
    whileHover: {
      y: -4,
      scale: 1.015,
      transition: LUXURY_SPRING,
    },
    whileTap: {
      scale: 0.985,
      transition: { duration: 0.16, ease: EASE_LUXURY },
    },
  }
}

// Counts smoothly from 0 -> target on mount or value change (respects reduced motion)
export function CountUpNumber({ value = 0, duration = 750, reduced = false }) {
  const safeTarget = Number.isFinite(Number(value)) ? Number(value) : 0
  const [display, setDisplay] = useState(reduced ? safeTarget : 0)

  useEffect(() => {
    if (reduced) {
      setDisplay(safeTarget)
      return undefined
    }

    let rafId
    const startTime = performance.now()
    const from = 0

    const step = (now) => {
      const elapsed = now - startTime
      const progress = Math.min(elapsed / duration, 1)
      // Cubic ease-out (zero bounce)
      const eased = 1 - Math.pow(1 - progress, 3)
      const current = Math.round(from + (safeTarget - from) * eased)
      setDisplay(current)
      if (progress < 1) {
        rafId = requestAnimationFrame(step)
      }
    }

    rafId = requestAnimationFrame(step)
    return () => cancelAnimationFrame(rafId)
  }, [safeTarget, duration, reduced])

  return display
}

// Samples a cubic Bezier curve into arrays of x and y offsets for pure transform animation
export function sampleCubicBezier(p0, p1, p2, p3, steps = 20) {
  const xs = []
  const ys = []
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps
    const u = 1 - t
    const x =
      u * u * u * p0.x +
      3 * u * u * t * p1.x +
      3 * u * t * t * p2.x +
      t * t * t * p3.x
    const y =
      u * u * u * p0.y +
      3 * u * u * t * p1.y +
      3 * u * t * t * p2.y +
      t * t * t * p3.y
    xs.push(x)
    ys.push(y)
  }
  return { xs, ys }
}
