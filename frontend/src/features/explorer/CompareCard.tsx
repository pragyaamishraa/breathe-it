import { AnimatePresence, motion } from 'framer-motion'
import { CloudOff, X } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Skeleton } from '../../components/ui/Skeleton'
import { categoryColor } from '../../lib/aqi'
import { POLLUTANT_NAMES, shown, timeLabel } from '../../lib/format'
import type { CompareResult, Place } from '../../lib/types'
import { springs } from '../../motion/springs'

type Props = {
  place: Place
  result?: CompareResult
  waiting: boolean
  onRemove: () => void
  onRetry: () => void
  onOpenDashboard: () => void
}

export function CompareCard({ place, result, waiting, onRemove, onRetry, onOpenDashboard }: Props) {
  const [open, setOpen] = useState(false)
  const data = result?.data
  const category = data?.indian_aqi.category ?? null
  return (
    <motion.li layout initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.92 }} transition={springs.gentle}>
      <Card whileHover={{ y: -5 }} className="h-full space-y-3 border-t-4 p-5" style={{ borderTopColor: categoryColor(category) }}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-xl">{place.name}</h2>
            <p className="text-xs text-mauve">{place.detail}</p>
          </div>
          <button type="button" onClick={onRemove} aria-label={`Remove ${place.name}`} className="cursor-pointer rounded-full p-2 hover:bg-blush-soft">
            <X className="size-4" />
          </button>
        </div>
        {data ? (
          <>
            <p>
              <span className="font-display text-5xl">{shown(data.indian_aqi.value)}</span>
              <span className="ml-2 text-sm font-semibold">{category ?? 'Unavailable'}</span>
            </p>
            <p className="text-xs">Estimated Indian AQI (modelled)</p>
            {data.indian_aqi.reason && <p className="text-xs">{data.indian_aqi.reason}</p>}
            <p className="text-sm">US AQI <strong>{shown(data.us_aqi.value)}</strong> {data.us_aqi.category}</p>
            <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="cursor-pointer text-sm font-semibold underline">
              {open ? 'Hide details' : 'Show pollutants'}
            </button>
            <AnimatePresence initial={false}>
              {open && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <dl className="grid grid-cols-2 gap-1 text-xs">
                    {data.pollutants.map((p) => (
                      <div key={p.id} className="contents">
                        <dt>{POLLUTANT_NAMES[p.id]}</dt>
                        <dd className="text-right">{p.concentration === null ? 'No value' : `${p.concentration} ${p.unit}`}</dd>
                      </div>
                    ))}
                  </dl>
                  <p className="mt-2 text-xs">
                    {timeLabel(data.valid_at)} local{data.meta.stale && '. Older cached data'}
                  </p>
                  <Button variant="secondary" className="mt-3 w-full" onClick={onOpenDashboard}>Open dashboard</Button>
                </motion.div>
              )}
            </AnimatePresence>
          </>
        ) : result?.error ? (
          <div role="alert" className="space-y-3 text-sm">
            <CloudOff aria-hidden="true" className="text-mauve" />
            <p>{result.error.message}</p>
            <Button variant="secondary" onClick={onRetry}>Try again</Button>
          </div>
        ) : waiting ? (
          <div role="status" aria-label={`Loading ${place.name}`}><Skeleton className="h-28" /></div>
        ) : (
          <p className="text-sm">No result yet.</p>
        )}
      </Card>
    </motion.li>
  )
}
