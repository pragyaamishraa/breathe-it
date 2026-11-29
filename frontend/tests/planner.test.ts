import { describe, expect, it } from 'vitest'
import { advice, bestSlot, hoursInWindow } from '../src/features/planner/rank'
import type { ForecastHour } from '../src/lib/types'

// synthetic test fixtures, not readings
const hour = (h: number, value: number | null): ForecastHour => ({
  time: `2026-01-10T${String(h).padStart(2, '0')}:00:00+05:30`,
  kind: 'forecast',
  indian_aqi: value,
  us_aqi: 50,
  pollutants: {},
})

describe('hoursInWindow', () => {
  it('keeps the chosen day and excludes the end hour', () => {
    const hours = [hour(5, 1), hour(6, 2), hour(7, 3), hour(8, 4)]
    expect(hoursInWindow(hours, '2026-01-10', 6, 8)).toEqual([hours[1], hours[2]])
    expect(hoursInWindow(hours, '2026-01-11', 0, 24)).toEqual([])
  })
})

describe('bestSlot', () => {
  it('finds the lowest average block', () => {
    const slot = bestSlot([hour(6, 200), hour(7, 90), hour(8, 110), hour(9, 300)], 2, 'indian_aqi')
    expect(slot?.mean).toBe(100)
    expect(slot?.hours).toHaveLength(2)
  })

  it('never treats missing values as clean air', () => {
    expect(bestSlot([hour(6, null), hour(7, 150)], 1, 'indian_aqi')?.mean).toBe(150)
    expect(bestSlot([hour(6, null)], 1, 'indian_aqi')).toBeNull()
  })

  it('does not join hours across a gap', () => {
    expect(bestSlot([hour(6, 10), hour(8, 10)], 2, 'indian_aqi')).toBeNull()
  })
})

describe('advice', () => {
  it('is more cautious for strenuous activity', () => {
    expect(advice(150, true)).not.toBe(advice(150, false))
    expect(advice(250, false)).toContain('postponing')
  })
})
