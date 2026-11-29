export const POLLUTANT_NAMES: Record<string, string> = {
  pm2_5: 'PM2.5',
  pm10: 'PM10',
  no2: 'NO₂',
  so2: 'SO₂',
  o3: 'Ozone',
  co: 'CO',
  nh3: 'Ammonia',
}

/*
 * API timestamps already carry the location's local offset, so we read the
 * wall-clock parts straight from the string instead of using the browser's zone.
 */
export const dateOf = (iso: string) => iso.slice(0, 10)
export const hourOf = (iso: string) => Number(iso.slice(11, 13))
export const clock = (iso: string) => iso.slice(11, 16)

export const dayLabel = (date: string) =>
  new Date(`${date.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })

export const timeLabel = (iso: string) => `${dayLabel(iso)}, ${clock(iso)}`

export const shown = (value: number | null | undefined) => value ?? '–'
