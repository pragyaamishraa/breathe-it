import { motion, useReducedMotion } from 'framer-motion'
import { useLocationContext } from '../features/location/LocationContext'
import { categoryColor } from '../lib/aqi'

const blobs = [
  { className: '-left-24 -top-24 size-[26rem] bg-blush/45', x: [0, 60, 0], y: [0, 40, 0], duration: 22 },
  { className: '-right-32 top-1/4 size-[30rem] bg-lavender/35', x: [0, -50, 0], y: [0, 60, 0], duration: 28 },
  { className: '-bottom-40 left-1/4 size-[28rem] bg-rose/20', x: [0, 40, 0], y: [0, -50, 0], duration: 25 },
]

export function AmbientBackground() {
  const reduceMotion = useReducedMotion()
  const { mood } = useLocationContext()
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      {/* soft wash that follows the AQI category on screen */}
      <div
        className="absolute inset-x-0 top-0 h-2/3 transition-colors duration-1000"
        style={{
          backgroundColor: mood ? categoryColor(mood) : 'transparent',
          opacity: 0.14,
          maskImage: 'linear-gradient(black, transparent)',
        }}
      />
      {blobs.map(({ className, x, y, duration }) => (
        <motion.div
          key={className}
          className={`absolute rounded-full blur-3xl ${className}`}
          animate={reduceMotion ? undefined : { x, y }}
          transition={{ duration, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}
    </div>
  )
}
