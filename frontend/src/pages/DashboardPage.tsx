import { motion } from 'framer-motion'
import { RefreshCw } from 'lucide-react'
import { useEffect } from 'react'
import { ButtonLink, Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Freshness, SourceNote } from '../components/ui/DataNotes'
import { ErrorState } from '../components/ui/ErrorState'
import { PageHeader } from '../components/ui/PageHeader'
import { Skeleton } from '../components/ui/Skeleton'
import { AqiGauge } from '../features/dashboard/AqiGauge'
import { PollutantCard } from '../features/dashboard/PollutantCard'
import { LocationBar } from '../features/location/LocationBar'
import { useLocationContext } from '../features/location/LocationContext'
import { categoryColor, guidance } from '../lib/aqi'
import { POLLUTANT_NAMES, shown, timeLabel } from '../lib/format'
import { useCurrentAir } from '../lib/queries'
import { stagger } from '../motion/variants'

export function DashboardPage() {
  const { place, setMood } = useLocationContext()
  const { data, error, isFetching, refetch } = useCurrentAir(place)
  const category = data?.indian_aqi.category ?? null

  useEffect(() => {
    setMood(category)
    return () => setMood(null)
  }, [category, setMood])

  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" intro="Modelled air quality for the current hour." />
      <LocationBar />
      {!data ? (
        error ? (
          <ErrorState title="Couldn't load air quality" message={error.message} onRetry={() => void refetch()} />
        ) : (
          <div role="status" aria-label="Loading air quality" className="grid gap-4 md:grid-cols-2">
            <Skeleton className="h-80" />
            <Skeleton className="h-80" />
          </div>
        )
      ) : (
        <motion.div key={`${place.latitude},${place.longitude}`} variants={stagger} initial="initial" animate="animate" className="space-y-6">
          <Freshness meta={data.meta} refreshFailed={!!error} onRetry={() => void refetch()} />
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="text-center">
              <h2 className="text-xl">Estimated Indian AQI</h2>
              <p className="mb-2 text-xs">CPCB method on modelled data. Not an official reading.</p>
              <AqiGauge value={data.indian_aqi.value} category={data.indian_aqi.category} />
              {data.indian_aqi.reason && <p className="text-sm">{data.indian_aqi.reason}</p>}
              {data.indian_aqi.extrapolated && <p className="text-xs">Severe-range value extrapolated by this app.</p>}
            </Card>
            <div className="flex flex-col gap-4">
              <Card className="flex-1 border-l-4" style={{ borderLeftColor: categoryColor(category) }}>
                <h2 className="text-xl">Right now</h2>
                <p className="mt-2 leading-relaxed">{guidance(category)}</p>
                {data.indian_aqi.dominant_pollutant && (
                  <p className="mt-2 text-sm">
                    Highest sub-index: <strong>{POLLUTANT_NAMES[data.indian_aqi.dominant_pollutant]}</strong>.
                  </p>
                )}
                <p className="mt-2 text-xs">General guidance, not medical advice. Model hour: {timeLabel(data.valid_at)}.</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <ButtonLink to="/planner">Plan my day</ButtonLink>
                  <Button variant="secondary" disabled={isFetching} onClick={() => void refetch()}>
                    <RefreshCw aria-hidden="true" className={isFetching ? 'size-4 motion-safe:animate-spin' : 'size-4'} /> Refresh
                  </Button>
                </div>
              </Card>
              <Card>
                <h2 className="text-xl">US AQI</h2>
                <p className="text-xs">A separate standard, calculated by Open-Meteo.</p>
                <p className="mt-2 flex items-baseline gap-3">
                  <span className="font-display text-4xl">{shown(data.us_aqi.value)}</span>
                  <span className="text-sm font-semibold">{data.us_aqi.category ?? data.us_aqi.reason}</span>
                </p>
              </Card>
            </div>
          </div>
          <section aria-labelledby="pollutants">
            <h2 id="pollutants" className="mb-3 text-2xl">Pollutants</h2>
            <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.pollutants.map((p) => (
                <PollutantCard key={p.id} pollutant={p} dominant={p.id === data.indian_aqi.dominant_pollutant} />
              ))}
            </div>
          </section>
          <SourceNote meta={data.meta} />
        </motion.div>
      )}
    </div>
  )
}
