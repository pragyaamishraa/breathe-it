import type { Transition } from 'framer-motion'

/** The only three springs in the app. */
export const springs = {
  gentle: { type: 'spring', stiffness: 120, damping: 20 },
  snappy: { type: 'spring', stiffness: 420, damping: 30 },
  soft: { type: 'spring', stiffness: 70, damping: 18 },
} satisfies Record<string, Transition>
