import { describe, expect, it } from 'vitest'
import { pageTitle } from '../src/app/navigation'
import { isPlace, placeKey, toPlace } from '../src/features/location/places'
import { categoryColor, guidance } from '../src/lib/aqi'
import { clock, dateOf, hourOf, shown } from '../src/lib/format'

describe('format', () => {
  const iso = '2026-01-10T07:00:00+05:30'
  it('reads the local wall-clock time whatever the browser zone', () => {
    expect([dateOf(iso), hourOf(iso), clock(iso)]).toEqual(['2026-01-10', 7, '07:00'])
  })
  it('shows a dash for missing values but keeps zero', () => {
    expect(shown(null)).toBe('–')
    expect(shown(0)).toBe(0)
  })
})

describe('aqi presentation', () => {
  it('has a neutral fallback when the category is unavailable', () => {
    expect(categoryColor(null)).toBe('#b7a9cf')
    expect(guidance(null)).toContain('not enough data')
  })
})

describe('places', () => {
  it('builds a place from a search result', () => {
    const place = toPlace({ name: 'Lucknow', region: 'Uttar Pradesh', country: 'India', latitude: 26.85, longitude: 80.92, timezone: null })
    expect(place.detail).toBe('Uttar Pradesh, India')
    expect(placeKey(place)).toBe('26.85,80.92')
  })
  it('rejects corrupt saved data', () => {
    expect(isPlace(null)).toBe(false)
    expect(isPlace({ name: 'x', latitude: 'a', longitude: 1 })).toBe(false)
  })
})

describe('page titles', () => {
  it('names each section', () => {
    expect(pageTitle('/forecast')).toBe('Forecast · Breathe it')
    expect(pageTitle('/')).toBe('Breathe it')
    expect(pageTitle('/nope')).toBe('Page not found · Breathe it')
  })
})
