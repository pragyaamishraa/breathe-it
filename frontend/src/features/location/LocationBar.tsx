import { LocateFixed, MapPin } from 'lucide-react'
import { useState } from 'react'
import { Chip } from '../../components/ui/Chip'
import { useLocationContext } from './LocationContext'
import { LocationSearch } from './LocationSearch'
import { placeKey, PRESETS } from './places'

export function LocationBar() {
  const { place, setPlace } = useLocationContext()
  const [message, setMessage] = useState('')

  const locate = () => {
    if (!navigator.geolocation) return setMessage('This browser cannot share a location.')
    setMessage('Finding you…')
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setMessage('')
        setPlace({ name: 'Your location', latitude: coords.latitude, longitude: coords.longitude })
      },
      () => setMessage('Location was not shared. Search for a city instead.'),
      { timeout: 10_000, maximumAge: 600_000 },
    )
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <p className="flex shrink-0 items-center gap-2 font-display text-xl">
          <MapPin aria-hidden="true" className="text-mauve" />
          {place.name}
          {place.detail && <span className="font-sans text-xs text-mauve">{place.detail}</span>}
        </p>
        <div className="md:ml-auto md:w-80">
          <LocationSearch onSelect={setPlace} />
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Chip onClick={locate}>
          <LocateFixed aria-hidden="true" className="size-3.5" /> Use my location
        </Chip>
        {PRESETS.map((p) => (
          <Chip key={p.name} active={placeKey(p) === placeKey(place)} onClick={() => setPlace(p)}>
            {p.name}
          </Chip>
        ))}
      </div>
      <p role="status" className="text-xs">{message}</p>
    </div>
  )
}
