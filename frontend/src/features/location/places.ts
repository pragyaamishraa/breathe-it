import type { Place, SearchResult } from '../../lib/types'

/** Fallback choices. Coordinates only, never readings. */
export const PRESETS: Place[] = [
  { name: 'Lucknow', detail: 'Uttar Pradesh, India', latitude: 26.85, longitude: 80.92 },
  { name: 'New Delhi', detail: 'India', latitude: 28.61, longitude: 77.21 },
  { name: 'Mumbai', detail: 'Maharashtra, India', latitude: 19.08, longitude: 72.88 },
  { name: 'Bengaluru', detail: 'Karnataka, India', latitude: 12.97, longitude: 77.59 },
]

export const placeKey = (p: Place) => `${p.latitude.toFixed(2)},${p.longitude.toFixed(2)}`

export const toPlace = (r: SearchResult): Place => ({
  name: r.name,
  detail: [r.region, r.country].filter(Boolean).join(', '),
  latitude: r.latitude,
  longitude: r.longitude,
})

export const isPlace = (v: unknown): boolean => {
  const p = v as Place | null
  return !!p && typeof p.name === 'string' && Number.isFinite(p.latitude) && Number.isFinite(p.longitude)
}
