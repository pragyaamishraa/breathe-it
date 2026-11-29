import { animate, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { categoryColor } from '../../lib/aqi'
import { springs } from '../../motion/springs'

const ARC = 'M 42.3 157.7 A 80 80 0 1 1 157.7 157.7'
const PATH = 'M 43.4 156.6 A 80 80 0 1 1 156.6 156.6'

function CountUp({ value }: { value: number }) {
  const reduce = useReducedMotion()
  const [display, setDisplay] = useState(0)
  useEffect(() => {
    if (reduce) return setDisplay(value)
    const controls = animate(0, value, { duration: 1, ease: 'easeOut', onUpdate: (v) => setDisplay(Math.round(v)) })
    return () => controls.stop()
  }, [value, reduce])
  return <>{display}</>
}

export function AqiGauge({ value, category }: { value: number | null; category: string | null }) {
  const reduce = useReducedMotion()
  const color = categoryColor(category)
  const label = value === null ? 'Air quality index unavailable' : `Air quality index ${value}, ${category}, on a scale to 500`
  return (
    <div role="img" aria-label={label} className="relative mx-auto w-full max-w-72">
      <svg viewBox="0 0 200 175" className="w-full">
        <path d={ARC} fill="none" stroke="#f6dde0" strokeWidth="16" strokeLinecap="round" />
        {value !== null && (
          <motion.path
            d={PATH}
            fill="none"
            stroke={color}
            strokeWidth="16"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: Math.max(0.01, Math.min(value, 500) / 500) }}
            transition={reduce ? { duration: 0 } : springs.soft}
          />
        )}
      </svg>
      <div aria-hidden="true" className="absolute inset-0 flex flex-col items-center justify-center pt-3 text-center">
        <span className="font-display text-6xl text-coffee-deep">
          {value === null ? '–' : <CountUp value={value} />}
        </span>
        <span className="mt-1 max-w-36 text-sm font-semibold">{category ?? 'Unavailable'}</span>
      </div>
    </div>
  )
}
