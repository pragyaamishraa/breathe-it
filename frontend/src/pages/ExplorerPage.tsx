import { AnimatePresence, motion } from 'framer-motion'
import { Building2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Chip } from '../components/ui/Chip'
import { SourceNote } from '../components/ui/DataNotes'
import { EmptyState } from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/ErrorState'
import { PageHeader } from '../components/ui/PageHeader'
import { CompareCard } from '../features/explorer/CompareCard'
import { useLocationContext } from '../features/location/LocationContext'
import { LocationSearch } from '../features/location/LocationSearch'
import { isPlace, placeKey, PRESETS } from '../features/location/places'
import { useCompare, useCurrentAir } from '../lib/queries'
import type { CompareResult, Place } from '../lib/types'
import { useStoredState } from '../lib/useStoredState'

const MAX = 4
const isList = (v: unknown) => Array.isArray(v) && v.length <= MAX && v.every(isPlace)

export function ExplorerPage() {
  const [places, setPlaces] = useStoredState<Place[]>('breathe.compare', [], isList)
  const [sorted, setSorted] = useState(false)
  const { setPlace } = useLocationContext()
  const navigate = useNavigate()

  // /compare needs at least two places; a single one uses the current-air endpoint
  const compare = useCompare(places)
  const single = useCurrentAir(places[0] ?? PRESETS[0])
  const one = places.length === 1
  const active = one ? single : compare
  const full = places.length >= MAX

  const add = (place: Place) =>
    setPlaces((list) =>
      list.length >= MAX || list.some((p) => placeKey(p) === placeKey(place)) ? list : [...list, place],
    )

  const items = places.map((place, i) => {
    let result: CompareResult | undefined = one ? undefined : compare.data?.results[i]
    if (one && single.data) result = { name: place.name, data: single.data, error: null }
    if (!result && active.error) result = { name: place.name, data: null, error: { code: 'request_failed', message: active.error.message } }
    return { place, result }
  })
  if (sorted) {
    const value = (r?: CompareResult) => r?.data?.indian_aqi.value ?? Infinity
    items.sort((a, b) => value(a.result) - value(b.result) || 0)
  }
  const meta = items.find((i) => i.result?.data)?.result?.data?.meta

  return (
    <div className="space-y-6">
      <PageHeader title="City Explorer" intro="Compare modelled air quality for up to four places." />
      <LocationSearch onSelect={add} disabled={full} label={full ? 'Four cities is the limit' : 'Add a city to compare'} />
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <Chip key={p.name} disabled={full || places.some((x) => placeKey(x) === placeKey(p))} onClick={() => add(p)}>
            + {p.name}
          </Chip>
        ))}
        {places.length > 1 && <Chip active={sorted} onClick={() => setSorted(!sorted)}>Cleanest first</Chip>}
      </div>
      {places.length === 0 ? (
        <EmptyState icon={Building2} title="No cities yet" message="Search above or pick a city to start comparing." />
      ) : (
        <>
          {compare.error && compare.data && <ErrorState title="Couldn't refresh" message="Showing the last results." onRetry={() => void compare.refetch()} />}
          <motion.ul layout className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <AnimatePresence mode="popLayout">
              {items.map(({ place, result }) => (
                <CompareCard
                  key={placeKey(place)}
                  place={place}
                  result={result}
                  waiting={active.isFetching}
                  onRemove={() => setPlaces((list) => list.filter((p) => placeKey(p) !== placeKey(place)))}
                  onRetry={() => void active.refetch()}
                  onOpenDashboard={() => {
                    setPlace(place)
                    void navigate('/dashboard')
                  }}
                />
              ))}
            </AnimatePresence>
          </motion.ul>
          {one && <p className="text-sm">Add another city to compare.</p>}
          {meta && <SourceNote meta={meta} />}
        </>
      )}
    </div>
  )
}
