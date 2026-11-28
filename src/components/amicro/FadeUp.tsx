import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'motion/react'

/**
 * Adapted from Amicro's Fade Up entrance component.
 * Source: https://github.com/Subhan-code/Amicro--Micro-transitions-/blob/main/registry/ui/entrance/fade-up.tsx
 * Copyright (c) 2026 SYED SUBHAN UDDIN — MIT. Import adapted from framer-motion to motion/react.
 */
interface FadeUpProps {
  children: ReactNode
  duration?: number
  delay?: number
  yOffset?: number
  className?: string
}

export function FadeUp({ children, duration = 0.42, delay = 0, yOffset = 10, className = '' }: FadeUpProps) {
  const reduceMotion = useReducedMotion()
  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: yOffset }}
      animate={{ opacity: 1, y: 0 }}
      transition={reduceMotion ? { duration: 0 } : { duration, delay, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  )
}
