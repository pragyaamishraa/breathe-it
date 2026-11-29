import { createContext, useContext, useState, type ReactNode } from 'react'
import type { Place } from '../../lib/types'
import { useStoredState } from '../../lib/useStoredState'
import { isPlace, PRESETS } from './places'

type Value = {
  place: Place
  setPlace: (place: Place) => void
  /** AQI category of the place on screen, used to tint the background. */
  mood: string | null
  setMood: (category: string | null) => void
}

const Context = createContext<Value | null>(null)

export function LocationProvider({ children }: { children: ReactNode }) {
  const [place, setPlace] = useStoredState<Place>('breathe.place', PRESETS[0], isPlace)
  const [mood, setMood] = useState<string | null>(null)
  return <Context.Provider value={{ place, setPlace, mood, setMood }}>{children}</Context.Provider>
}

export function useLocationContext() {
  const value = useContext(Context)
  if (!value) throw new Error('LocationProvider is missing')
  return value
}
