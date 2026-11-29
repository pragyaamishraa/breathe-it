/** Presentation only. Values and categories are calculated by the backend. */
const COLORS: Record<string, string> = {
  Good: '#5f8f6b',
  Satisfactory: '#8a9a4e',
  Moderate: '#c4922f',
  'Moderately Polluted': '#c4922f',
  'Unhealthy for Sensitive Groups': '#c9743d',
  Poor: '#c9743d',
  Unhealthy: '#b85450',
  'Very Poor': '#b85450',
  'Very Unhealthy': '#8f4a72',
  Severe: '#7d3440',
  Hazardous: '#7d3440',
}

export const categoryColor = (category: string | null) =>
  (category && COLORS[category]) || '#b7a9cf'

const GUIDANCE: Record<string, string> = {
  Good: 'A comfortable time for outdoor plans.',
  Satisfactory: 'Fine for most plans. Very sensitive people may want to take it a little easier.',
  'Moderately Polluted':
    'Consider shorter or lighter outdoor effort, especially if you are sensitive to pollution.',
  Poor: 'Consider moving strenuous activity indoors or to a cleaner hour.',
  'Very Poor': 'Limiting time outdoors is sensible. Look for a cleaner window in the forecast.',
  Severe: 'Best to avoid outdoor exertion where you can and follow local advisories.',
}

export const guidance = (category: string | null) =>
  (category && GUIDANCE[category]) || 'There is not enough data to suggest anything yet.'
