import { motion } from 'framer-motion'
import { useState } from 'react'
import { Card } from '../components/ui/Card'
import { Chip } from '../components/ui/Chip'
import { Freshness, SourceNote } from '../components/ui/DataNotes'
import { ErrorState } from '../components/ui/ErrorState'
import { PageHeader } from '../components/ui/PageHeader'
import { Segmented } from '../components/ui/Segmented'
import { Skeleton } from '../components/ui/Skeleton'
import { LocationBar } from '../features/location/LocationBar'
import { useLocationContext } from '../features/location/LocationContext'
import { ACTIVITIES, hoursInWindow, type Standard } from '../features/planner/rank'
import { Recommendation } from '../features/planner/Recommendation'
import { dayLabel } from '../lib/format'
import { useForecast } from '../lib/queries'
import { stagger } from '../motion/variants'

const hourText = (h: number) => `${String(h).padStart(2, '0')}:00`
const select = 'min-h-11 cursor-pointer rounded-full border border-coffee/15 bg-ivory px-4 text-sm'

export function PlannerPage() {
  const { place } = useLocationContext()
  const { data, error, refetch } = useForecast(place)
  const [chosen, setChosen] = useState<string[]>(['walk'])
  const [date, setDate] = useState('')
  const [from, setFrom] = useState(6)
  const [to, setTo] = useState(21)
  const [standard, setStandard] = useState<Standard>('indian_aqi')

  const day = data?.daily.find((d) => d.date === date)?.date ?? data?.daily[0]?.date ?? ''
  const hours = data ? hoursInWindow(data.hourly, day, from, to) : []
  const toggle = (id: string) =>
    setChosen((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]))

  return (
    <div className="space-y-6">
      <PageHeader title="Smart Day Planner" intro="Pick what you want to do and when. We find the lowest forecast AQI in your window. Forecasts can be wrong, and this is not medical advice." />
      <LocationBar />
      {data ? (
        <>
          <Freshness meta={data.meta} refreshFailed={!!error} onRetry={() => void refetch()} />
          <Card className="space-y-4">
            <div role="group" aria-label="Activities" className="flex flex-wrap gap-2">
              {ACTIVITIES.map((a) => (
                <Chip key={a.id} active={chosen.includes(a.id)} onClick={() => toggle(a.id)}>
                  <a.icon aria-hidden="true" className="size-3.5" /> {a.name}
                </Chip>
              ))}
            </div>
            <div className="flex flex-wrap items-end gap-3 text-xs font-semibold">
              <label className="grid gap-1">Day
                <select className={select} value={day} onChange={(e) => setDate(e.target.value)}>
                  {data.daily.map((d) => <option key={d.date} value={d.date}>{dayLabel(d.date)}</option>)}
                </select>
              </label>
              <label className="grid gap-1">From
                <select className={select} value={from} onChange={(e) => {
                  const value = Number(e.target.value)
                  setFrom(value)
                  if (to <= value) setTo(value + 1)
                }}>
                  {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{hourText(h)}</option>)}
                </select>
              </label>
              <label className="grid gap-1">Until
                <select className={select} value={to} onChange={(e) => setTo(Number(e.target.value))}>
                  {Array.from({ length: 24 - from }, (_, i) => from + i + 1).map((h) => <option key={h} value={h}>{hourText(h)}</option>)}
                </select>
              </label>
              <Segmented label="Rank by" value={standard} onChange={setStandard} options={[{ value: 'indian_aqi', label: 'Est. Indian AQI' }, { value: 'us_aqi', label: 'US AQI' }]} />
            </div>
            <p className="text-xs">Times are local to {place.name}.</p>
          </Card>
          {chosen.length === 0 ? (
            <p role="status" className="text-sm">Choose at least one activity.</p>
          ) : hours.length === 0 ? (
            <p role="status" className="text-sm">No forecast hours are left in this window. Try a later time or another day.</p>
          ) : (
            <motion.div key={`${day}-${chosen.length}`} variants={stagger} initial="initial" animate="animate" className="space-y-3">
              {ACTIVITIES.filter((a) => chosen.includes(a.id)).map((a) => (
                <Recommendation key={a.id} activity={a} hours={hours} standard={standard} />
              ))}
            </motion.div>
          )}
          <SourceNote meta={data.meta} />
        </>
      ) : error ? (
        <ErrorState title="Couldn't load the forecast" message={error.message} onRetry={() => void refetch()} />
      ) : (
        <div role="status" aria-label="Loading forecast"><Skeleton className="h-64" /></div>
      )}
    </div>
  )
}
