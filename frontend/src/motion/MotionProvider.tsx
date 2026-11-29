import { MotionConfig } from 'framer-motion'
import type { ReactNode } from 'react'
import { springs } from './springs'

/** reducedMotion="user" turns off transform and layout animation when the OS asks. */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={springs.gentle}>
      {children}
    </MotionConfig>
  )
}
