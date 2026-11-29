import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { Card } from '../../components/ui/Card'
import { categoryColor } from '../../lib/aqi'
import { clock, hourOf, POLLUTANT_NAMES, shown } from '../../lib/format'
import type { ForecastHour } from '../../lib/types'
import { fadeUp } from '../../motion/variants'
import { advice, bestSlot, type Activity, type Standard } from './rank'

const endOf = (iso: string) => `${String((hourOf(iso) + 1) % 24).padStart(2, '0')}:${iso.slice(14, 16)}`

// bar colour uses the same bands the index is read against
const bandName = (v: number) =>
  v <= 50 ? 'Good' : v <= 100 ? 'Satisfactory' : v <= 200 ? 'Moderate' : v <= 300 ? 'Poor' : v <= 400 ? 'Very Poor' : 'Severe'

export function Recommendation({ activity, hours, standard }: { activity: Activity; hours: ForecastHour[]; standard: Standard }) {
  const [open, setOpen] = useState(false)
  const slot = bestSlot(hours, activity.hours, standard)
  const name = standard === 'indian_aqi' ? 'est. Indian AQI' : 'US AQI'
  return (
    <Card variants={fadeUp} layout>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full cursor-pointer items-center gap-4 text-left">
        <span className="rounded-full bg-lavender-soft p-3"><activity.icon aria-hidden="true" /></span>
        <span className="flex-1">
          <span className="block font-display text-xl">{activity.name} · {activity.hours} h</span>
          <span className="block text-sm">
            {slot
              ? `Cleanest: ${clock(slot.hours[0].time)}–${endOf(slot.hours.at(-1)!.time)}, ${name} about ${slot.mean}`
              : 'No complete block of data in this window.'}
          </span>
        </span>
        <motion.span animate={{ rotate: open ? 180 : 0 }}><ChevronDown aria-hidden="true" /></motion.span>
      </button>
      {slot && <p className="mt-3 text-sm">{advice(slot.mean, activity.strenuous)}</p>}
      <AnimatePresence initial={false}>
        {open && (
          <motion.ol initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            {hours.map((h) => {
              const value = h[standard]
              const chosen = slot?.hours.includes(h)
              return (
                <li key={h.time} className={`mt-1 flex items-center gap-3 rounded-xl px-2 py-1.5 text-xs ${chosen ? 'bg-blush-soft font-semibold' : ''}`}>
                  <span className="w-11">{clock(h.time)}</span>
                  <span className="h-2 flex-1" aria-hidden="true">
                    <motion.span
                      className="block h-full rounded-full"
                      style={{ background: categoryColor(value === null ? null : bandName(value)) }}
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(value ?? 0, 500) / 5}%` }}
                    />
                  </span>
                  <span className="w-9 text-right">{shown(value)}</span>
                  <span className="hidden w-28 text-right sm:block">{POLLUTANT_NAMES.pm2_5} {shown(h.pollutants.pm2_5)}</span>
                  <span className="sr-only">{chosen ? 'suggested' : ''}</span>
                </li>
              )
            })}
          </motion.ol>
        )}
      </AnimatePresence>
    </Card>
  )
}
