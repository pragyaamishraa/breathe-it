import { AnimatePresence, motion } from 'framer-motion'
import { Minus, TrendingDown, TrendingUp } from 'lucide-react'
import { useState } from 'react'
import { Card } from '../components/ui/Card'
import { Freshness, SourceNote } from '../components/ui/DataNotes'
import { ErrorState } from '../components/ui/ErrorState'
import { PageHeader } from '../components/ui/PageHeader'
import { Segmented } from '../components/ui/Segmented'
import { Skeleton } from '../components/ui/Skeleton'
import { ForecastChart, type Row, type Series } from '../features/forecast/ForecastChart'
import { LocationBar } from '../features/location/LocationBar'
import { useLocationContext } from '../features/location/LocationContext'
import { clock, dayLabel, POLLUTANT_NAMES, shown, timeLabel } from '../lib/format'
import { useForecast } from '../lib/queries'
import type { ForecastAir } from '../lib/types'

const METRICS = ['indian_aqi', 'us_aqi', 'pm2_5', 'pm10', 'no2', 'o3'] as const
type Metric = (typeof METRICS)[number]
const metricName = (m: Metric) =>
  m === 'indian_aqi' ? 'Est. Indian AQI' : m === 'us_aqi' ? 'US AQI' : POLLUTANT_NAMES[m]

const TREND = {
  improving: { icon: TrendingDown, text: 'PM2.5 is forecast to fall' },
  worsening: { icon: TrendingUp, text: 'PM2.5 is forecast to rise' },
  steady: { icon: Minus, text: 'PM2.5 is forecast to stay about the same' },
  unknown: { icon: Minus, text: 'Not enough data to judge a trend' },
}

function Charts({ data }: { data: ForecastAir }) {
  const [view, setView] = useState<'hourly' | 'daily'>('hourly')
  const [metric, setMetric] = useState<Metric>('indian_aqi')
  const [range, setRange] = useState<'24' | '48' | '120'>('48')
  const [standard, setStandard] = useState<'indian' | 'us'>('indian')

  const hourly = view === 'hourly'
  const unit = metric.endsWith('aqi') ? 'index' : data.units[metric]
  const rows: Row[] = hourly
    ? data.hourly.slice(0, Number(range)).map((h) => ({
        label: range === '24' ? clock(h.time) : `${dayLabel(h.time).split(',')[0]} ${clock(h.time)}`,
        full: `${timeLabel(h.time)} (${h.kind})`,
        value: metric === 'indian_aqi' ? h.indian_aqi : metric === 'us_aqi' ? h.us_aqi : h.pollutants[metric],
      }))
    : data.daily.map((d) => ({
        label: dayLabel(d.date),
        full: `${dayLabel(d.date)}, ${d.hours} hours`,
        average: d.indian_aqi_average,
        peak: standard === 'indian' ? d.indian_aqi_peak : d.us_aqi_peak,
      }))
  const series: Series[] = hourly
    ? [{ key: 'value', name: metricName(metric) }]
    : standard === 'indian'
      ? [{ key: 'average', name: 'Average of hours' }, { key: 'peak', name: 'Peak hour' }]
      : [{ key: 'peak', name: 'US AQI peak hour' }]
  const empty = rows.every((r) => series.every((s) => r[s.key] == null))
  const title = hourly ? `${metricName(metric)} by hour (${unit})` : `Daily ${standard === 'indian' ? 'estimated Indian' : 'US'} AQI`

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented label="View" value={view} onChange={setView} options={[{ value: 'hourly', label: 'Hourly' }, { value: 'daily', label: 'Daily' }]} />
        {hourly ? (
          <Segmented label="Range" value={range} onChange={setRange} options={[{ value: '24', label: '24 hours' }, { value: '48', label: '48 hours' }, { value: '120', label: '5 days' }]} />
        ) : (
          <Segmented label="Standard" value={standard} onChange={setStandard} options={[{ value: 'indian', label: 'Est. Indian AQI' }, { value: 'us', label: 'US AQI' }]} />
        )}
      </div>
      {hourly && <Segmented label="Measure" value={metric} onChange={setMetric} options={METRICS.map((m) => ({ value: m, label: metricName(m) }))} />}
      <h2 className="text-xl">{title}</h2>
      <AnimatePresence mode="wait">
        <motion.div key={`${view}-${metric}-${range}-${standard}`} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
          {empty ? (
            <p className="py-24 text-center text-sm">No data for this measure.</p>
          ) : (
            <ForecastChart rows={rows} series={series} kind={hourly ? 'area' : 'bar'} />
          )}
        </motion.div>
      </AnimatePresence>
      <details className="text-sm">
        <summary className="cursor-pointer font-semibold">View as table</summary>
        <div className="mt-2 max-h-72 overflow-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr><th className="py-1">Time</th>{series.map((s) => <th key={s.key}>{s.name}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={String(r.full)} className="border-t border-coffee/10">
                  <td className="py-1">{r.full}</td>
                  {series.map((s) => <td key={s.key}>{shown(r[s.key] as number | null)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </Card>
  )
}

export function ForecastPage() {
  const { place } = useLocationContext()
  const { data, error, refetch } = useForecast(place)
  const trend = data && TREND[data.trend.direction]

  return (
    <div className="space-y-6">
      <PageHeader title="Forecast" intro="Model forecasts, up to 5 days. They are estimates and can be wrong. Today covers only the remaining hours." />
      <LocationBar />
      {data && trend ? (
        <>
          <Freshness meta={data.meta} refreshFailed={!!error} onRetry={() => void refetch()} />
          <Card className="flex items-center gap-4">
            <span className="rounded-full bg-lavender-soft p-3"><trend.icon aria-hidden="true" /></span>
            <div>
              <p className="font-semibold">
                {trend.text}
                {data.trend.change_percent !== null && ` (${data.trend.change_percent > 0 ? '+' : ''}${data.trend.change_percent}%)`}
              </p>
              <p className="text-xs">{data.trend.basis}.</p>
            </div>
          </Card>
          <Charts data={data} />
          <SourceNote meta={data.meta} />
        </>
      ) : error ? (
        <ErrorState title="Couldn't load the forecast" message={error.message} onRetry={() => void refetch()} />
      ) : (
        <div role="status" aria-label="Loading forecast"><Skeleton className="h-96" /></div>
      )}
    </div>
  )
}
