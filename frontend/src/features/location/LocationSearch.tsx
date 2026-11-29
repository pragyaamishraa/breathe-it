import { AnimatePresence, motion } from 'framer-motion'
import { Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLocationSearch } from '../../lib/queries'
import type { Place } from '../../lib/types'
import { toPlace } from './places'

type Props = { onSelect: (place: Place) => void; label?: string; disabled?: boolean }

export function LocationSearch({ onSelect, label = 'Search for a city', disabled }: Props) {
  const [text, setText] = useState('')
  const [query, setQuery] = useState('')
  useEffect(() => {
    const id = setTimeout(() => setQuery(text.trim()), 350)
    return () => clearTimeout(id)
  }, [text])

  const { data, error, isFetching } = useLocationSearch(query)
  const open = text.trim().length >= 2 && query === text.trim()
  const results = data?.results ?? []

  const pick = (place: Place) => {
    onSelect(place)
    setText('')
    setQuery('')
  }

  return (
    <form
      role="search"
      className="relative w-full"
      onSubmit={(e) => {
        e.preventDefault()
        if (open && results[0]) pick(toPlace(results[0]))
      }}
      onKeyDown={(e) => e.key === 'Escape' && setText('')}
    >
      <label className="flex min-h-12 items-center gap-3 rounded-full border border-coffee/15 bg-ivory/90 px-5 shadow-soft focus-within:border-mauve">
        <Search aria-hidden="true" className="size-4 text-mauve" />
        <span className="sr-only">{label}</span>
        <input
          type="search"
          value={text}
          disabled={disabled}
          maxLength={80}
          onChange={(e) => setText(e.target.value)}
          placeholder={label}
          className="w-full bg-transparent py-2 text-sm outline-none disabled:cursor-not-allowed"
        />
      </label>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="absolute inset-x-0 top-14 z-10 max-h-72 overflow-auto rounded-3xl border border-coffee/10 bg-ivory p-2 shadow-lift"
          >
            {error ? (
              <p role="alert" className="p-3 text-sm">{error.message}</p>
            ) : results.length ? (
              <ul>
                {results.map((r) => (
                  <li key={`${r.latitude},${r.longitude}`}>
                    <button
                      type="button"
                      onClick={() => pick(toPlace(r))}
                      className="w-full cursor-pointer rounded-2xl px-4 py-2 text-left text-sm hover:bg-blush-soft focus-visible:bg-blush-soft"
                    >
                      <strong>{r.name}</strong>{' '}
                      <span className="text-mauve">{toPlace(r).detail}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p role="status" className="p-3 text-sm">{isFetching ? 'Searching…' : 'No places found.'}</p>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  )
}
