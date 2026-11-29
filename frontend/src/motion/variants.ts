import type { Variants } from 'framer-motion'
import { springs } from './springs'

export const pageTransition: Variants = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0, transition: springs.gentle },
  exit: { opacity: 0, y: -10, transition: { duration: 0.15 } },
}

export const stagger: Variants = {
  initial: {},
  animate: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } },
}

export const fadeUp: Variants = {
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0, transition: springs.gentle },
}

export const hoverLift = {
  whileHover: { y: -4, transition: springs.snappy },
  whileTap: { scale: 0.98, transition: springs.snappy },
}
