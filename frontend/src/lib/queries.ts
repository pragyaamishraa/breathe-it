import { useQuery } from '@tanstack/react-query'
import { apiGet, apiPost } from './api'
import type { CompareResult, CurrentAir, ForecastAir, Place, SearchResult } from './types'

const at = (p: Place) => `lat=${p.latitude}&lon=${p.longitude}`

export const useCurrentAir = (place: Place) =>
  useQuery({
    queryKey: ['current', place.latitude, place.longitude],
    queryFn: ({ signal }) => apiGet<CurrentAir>(`/air/current?${at(place)}`, signal),
  })

export const useForecast = (place: Place) =>
  useQuery({
    queryKey: ['forecast', place.latitude, place.longitude],
    queryFn: ({ signal }) => apiGet<ForecastAir>(`/air/forecast?${at(place)}&days=5`, signal),
  })

export const useLocationSearch = (query: string) =>
  useQuery({
    queryKey: ['search', query.toLowerCase()],
    queryFn: ({ signal }) =>
      apiGet<{ results: SearchResult[] }>(`/locations/search?q=${encodeURIComponent(query)}`, signal),
    enabled: query.length >= 2,
    staleTime: 24 * 60 * 60_000,
  })

export const useCompare = (places: Place[]) =>
  useQuery({
    queryKey: ['compare', places.map((p) => [p.latitude, p.longitude])],
    queryFn: ({ signal }) =>
      apiPost<{ results: CompareResult[] }>(
        '/compare',
        {
          locations: places.map(({ name, latitude, longitude }) => ({
            name: name.slice(0, 80),
            latitude,
            longitude,
          })),
        },
        signal,
      ),
    enabled: places.length >= 2,
  })
