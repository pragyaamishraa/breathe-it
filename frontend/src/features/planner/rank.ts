/**
 * Finds the lowest-AQI block of hours inside a chosen window, from the real
 * forecast. There is no planner endpoint yet, so this runs in the browser.
 */
import { Bike, BookOpen, Footprints, PersonStanding, Wind, type LucideIcon } from 'lucide-react'
import { dateOf, hourOf } from '../../lib/format'
import type { ForecastHour } from '../../lib/types'

export type Activity = { id: string; name: string; hours: number; strenuous: boolean; icon: LucideIcon }

export const ACTIVITIES: Activity[] = [
  { id: 'walk', name: 'Walk', hours: 1, strenuous: false, icon: Footprints },
  { id: 'run', name: 'Run', hours: 1, strenuous: true, icon: PersonStanding },
  { id: 'cycle', name: 'Cycling', hours: 1, strenuous: true, icon: Bike },
  { id: 'study', name: 'Outdoor reading', hours: 2, strenuous: false, icon: BookOpen },
  { id: 'air', name: 'Open the windows', hours: 1, strenuous: false, icon: Wind },
]

export type Standard = 'indian_aqi' | 'us_aqi'

export const hoursInWindow = (hours: ForecastHour[], date: string, from: number, to: number) =>
  hours.filter((h) => dateOf(h.time) === date && hourOf(h.time) >= from && hourOf(h.time) < to)

export type Slot = { hours: ForecastHour[]; mean: number }

export function bestSlot(hours: ForecastHour[], length: number, standard: Standard): Slot | null {
  let best: Slot | null = null
  for (let i = 0; i + length <= hours.length; i++) {
    const block = hours.slice(i, i + length)
    const values = block.map((h) => h[standard])
    const consecutive = block.every((h, j) => j === 0 || hourOf(h.time) === hourOf(block[j - 1].time) + 1)
    if (!consecutive || values.some((v) => v === null)) continue
    const mean = Math.round((values as number[]).reduce((a, b) => a + b, 0) / length)
    if (!best || mean < best.mean) best = { hours: block, mean }
  }
  return best
}

export function advice(mean: number, strenuous: boolean) {
  if (mean <= 100) return 'This looks like a reasonable window.'
  if (mean <= 200)
    return strenuous
      ? 'Consider a shorter or gentler session, even at this cleanest time.'
      : 'Reasonable if you keep it short, especially if you are sensitive to pollution.'
  return 'Even the cleanest time looks polluted. Consider postponing or staying indoors.'
}
