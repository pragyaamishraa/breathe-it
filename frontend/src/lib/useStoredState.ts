import { useEffect, useState } from 'react'

/** localStorage-backed state that still works when storage is blocked or corrupt. */
export function useStoredState<T>(key: string, initial: T, isValid: (value: unknown) => boolean) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
      return isValid(saved) ? (saved as T) : initial
    } catch {
      return initial
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // storage unavailable: keep working in memory
    }
  }, [key, value])
  return [value, setValue] as const
}
