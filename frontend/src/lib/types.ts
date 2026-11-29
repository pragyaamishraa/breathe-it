/** Mirrors backend/app/schemas. */
export type Meta = {
  source: string
  disclaimer: string
  fetched_at: string
  stale: boolean
  timezone: string
  latitude: number
  longitude: number
}
export type Aqi = {
  standard: string
  label: string
  value: number | null
  category: string | null
  status: 'ok' | 'insufficient_data'
  reason: string | null
}
export type IndianAqi = Aqi & { dominant_pollutant: string | null; extrapolated: boolean }
export type Pollutant = {
  id: string
  unit: string
  concentration: number | null
  average: number | null
  averaging_hours: number
  valid_hours: number
  required_hours: number
  sub_index: number | null
}
export type CurrentAir = {
  meta: Meta
  kind: 'modelled' | 'forecast'
  valid_at: string
  indian_aqi: IndianAqi
  us_aqi: Aqi
  pollutants: Pollutant[]
}
export type ForecastHour = {
  time: string
  kind: 'modelled' | 'forecast'
  indian_aqi: number | null
  us_aqi: number | null
  pollutants: Record<string, number | null>
}
export type DaySummary = {
  date: string
  hours: number
  indian_aqi_average: number | null
  indian_aqi_peak: number | null
  us_aqi_peak: number | null
}
export type ForecastAir = {
  meta: Meta
  indian_aqi_label: string
  us_aqi_label: string
  units: Record<string, string>
  hourly: ForecastHour[]
  daily: DaySummary[]
  trend: {
    direction: 'improving' | 'worsening' | 'steady' | 'unknown'
    basis: string
    change_percent: number | null
  }
}
export type Place = { name: string; latitude: number; longitude: number; detail?: string }
export type SearchResult = {
  name: string
  region: string | null
  country: string | null
  latitude: number
  longitude: number
  timezone: string | null
}
export type CompareResult = {
  name: string
  data: CurrentAir | null
  error: { code: string; message: string } | null
}
