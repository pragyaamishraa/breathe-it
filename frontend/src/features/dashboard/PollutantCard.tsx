import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { Card } from '../../components/ui/Card'
import { POLLUTANT_NAMES, shown } from '../../lib/format'
import type { Pollutant } from '../../lib/types'
import { fadeUp } from '../../motion/variants'

export function PollutantCard({ pollutant: p, dominant }: { pollutant: Pollutant; dominant: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <Card variants={fadeUp} whileHover={{ y: -4 }} className="p-5">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="w-full cursor-pointer text-left">
        <span className="flex items-center justify-between">
          <span className="font-semibold">{POLLUTANT_NAMES[p.id] ?? p.id}</span>
          <span className="flex items-center gap-2">
            {dominant && <span className="rounded-full bg-blush-soft px-2 py-0.5 text-[11px] font-semibold">Dominant</span>}
            <motion.span animate={{ rotate: open ? 180 : 0 }}><ChevronDown aria-hidden="true" className="size-4" /></motion.span>
          </span>
        </span>
        <span className="mt-2 block">
          <span className="font-display text-3xl">{shown(p.concentration)}</span>{' '}
          <span className="text-xs">{p.concentration === null ? 'no value this hour' : `${p.unit}, this hour`}</span>
        </span>
      </button>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-blush-soft" aria-hidden="true">
        <motion.div
          className="h-full origin-left rounded-full bg-[#97427a]"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: Math.min(p.sub_index ?? 0, 500) / 500 }}
        />
      </div>
      <p className="mt-1 text-xs">{p.sub_index === null ? 'Sub-index unavailable' : `Sub-index ${p.sub_index} of 500`}</p>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <dl className="mt-3 grid grid-cols-2 gap-1 border-t border-coffee/10 pt-3 text-xs">
              <dt>{p.averaging_hours}-hour average</dt>
              <dd className="text-right">{p.average === null ? 'Not enough data' : `${p.average} ${p.unit}`}</dd>
              <dt>Hours available</dt>
              <dd className="text-right">{p.valid_hours} (needs {p.required_hours})</dd>
            </dl>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  )
}
