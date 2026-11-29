import { motion } from 'framer-motion'
import { useId } from 'react'
import { springs } from '../../motion/springs'

type Props<T extends string> = {
  label: string
  value: T
  options: Array<{ value: T; label: string }>
  onChange: (value: T) => void
}

export function Segmented<T extends string>({ label, value, options, onChange }: Props<T>) {
  const id = useId()
  return (
    <div role="group" aria-label={label} className="inline-flex flex-wrap rounded-3xl bg-blush-soft/60 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className="relative min-h-9 cursor-pointer rounded-full px-4 text-xs font-semibold"
        >
          {o.value === value && (
            <motion.span
              layoutId={id}
              transition={springs.snappy}
              className="absolute inset-0 rounded-full bg-ivory shadow-soft"
            />
          )}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  )
}
