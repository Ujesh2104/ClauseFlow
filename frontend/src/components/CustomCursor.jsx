import { useEffect, useState } from 'react'
import { motion, useMotionValue, useSpring } from 'framer-motion'

const RING_SPRING = { stiffness: 180, damping: 24, mass: 0.5 }
const STATE_TRANSITION = { duration: 0.24, ease: [0.22, 1, 0.36, 1] }

function detectCursorMode(target) {
  if (!target || typeof target.closest !== 'function') return 'default'
  if (target.closest('input, textarea, [contenteditable="true"]')) return 'text'
  if (target.closest('[data-cursor="card"]')) return 'card'
  if (target.closest('a, button, [role="button"], select, summary, [data-cursor="pointer"]')) {
    return 'pointer'
  }
  return 'default'
}

export default function CustomCursor() {
  const [isFinePointer, setIsFinePointer] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(pointer: fine)').matches : false
  )
  const [isVisible, setIsVisible] = useState(false)
  const [isPressed, setIsPressed] = useState(false)
  const [mode, setMode] = useState('default')

  const mouseX = useMotionValue(-100)
  const mouseY = useMotionValue(-100)

  const ringX = useSpring(mouseX, RING_SPRING)
  const ringY = useSpring(mouseY, RING_SPRING)

  // Listen for pointer-type changes (e.g. tablet docking/undocking a mouse)
  useEffect(() => {
    const mq = window.matchMedia('(pointer: fine)')
    const handleChange = (event) => setIsFinePointer(event.matches)
    setIsFinePointer(mq.matches)
    mq.addEventListener('change', handleChange)
    return () => mq.removeEventListener('change', handleChange)
  }, [])

  useEffect(() => {
    if (!isFinePointer) return undefined

    let hasMoved = false

    const handleMouseMove = (event) => {
      mouseX.set(event.clientX)
      mouseY.set(event.clientY)
      if (!hasMoved) {
        hasMoved = true
        setIsVisible(true)
      }
      setMode((prev) => {
        const next = detectCursorMode(event.target)
        return prev === next ? prev : next
      })
    }

    const handleMouseDown = () => setIsPressed(true)
    const handleMouseUp = () => setIsPressed(false)
    const handleMouseLeave = () => {
      setIsVisible(false)
      setIsPressed(false)
    }
    const handleMouseEnter = () => {
      if (hasMoved) setIsVisible(true)
    }

    window.addEventListener('mousemove', handleMouseMove, { passive: true })
    window.addEventListener('mousedown', handleMouseDown)
    window.addEventListener('mouseup', handleMouseUp)
    document.documentElement.addEventListener('mouseleave', handleMouseLeave)
    document.documentElement.addEventListener('mouseenter', handleMouseEnter)

    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mousedown', handleMouseDown)
      window.removeEventListener('mouseup', handleMouseUp)
      document.documentElement.removeEventListener('mouseleave', handleMouseLeave)
      document.documentElement.removeEventListener('mouseenter', handleMouseEnter)
    }
  }, [isFinePointer, mouseX, mouseY])

  if (!isFinePointer) return null

  const isMaroonMode = mode === 'pointer' || mode === 'card'
  const baseRingScale =
    mode === 'card' ? 2.2 : mode === 'pointer' ? 1.75 : mode === 'text' ? 0.55 : 1
  const ringScale = isPressed ? baseRingScale * 0.85 : baseRingScale
  const ringOpacity = !isVisible ? 0 : mode === 'text' ? 0.2 : 1

  const dotScale = isPressed ? 0.72 : mode === 'card' ? 0.65 : mode === 'text' ? 0.4 : 1
  const dotOpacity = !isVisible ? 0 : mode === 'text' ? 0.15 : 1

  return (
    <>
      {/* Outer Trailing Ring (34px) — Sibling fixed layer for zero blend-mode conflict */}
      <motion.div
        aria-hidden="true"
        style={{
          x: ringX,
          y: ringY,
          translateX: '-50%',
          translateY: '-50%',
        }}
        className={`pointer-events-none fixed top-0 left-0 z-[9998] ${
          isMaroonMode ? '' : 'mix-blend-difference'
        }`}
      >
        <motion.div
          animate={{
            scale: ringScale,
            opacity: ringOpacity,
          }}
          transition={STATE_TRANSITION}
          className={`h-[34px] w-[34px] rounded-full border transition-colors duration-200 ease-out ${
            mode === 'card'
              ? 'border-[#8B001C] bg-[#8B001C]/15 backdrop-blur-[2px]'
              : mode === 'pointer'
                ? 'border-[#8B001C] bg-[#8B001C]/15'
                : 'border-white/55 bg-transparent'
          }`}
        />
      </motion.div>

      {/* Inner Crisp Dot (6px) — Tight instant tracking with mix-blend-difference */}
      <motion.div
        aria-hidden="true"
        style={{
          x: mouseX,
          y: mouseY,
          translateX: '-50%',
          translateY: '-50%',
        }}
        className="pointer-events-none fixed top-0 left-0 z-[9999] mix-blend-difference"
      >
        <motion.div
          animate={{
            scale: dotScale,
            opacity: dotOpacity,
          }}
          transition={STATE_TRANSITION}
          className="h-1.5 w-1.5 rounded-full bg-white"
        />
      </motion.div>
    </>
  )
}
