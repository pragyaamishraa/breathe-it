/** Chat state: availability, message list and sending. */
import { useEffect, useRef, useState } from 'react'
import { ApiError, apiFetch } from '../../lib/api'
import type { Place } from '../../lib/types'
import { isPlace } from '../location/places'
import { streamChat } from './sse'

export type Message = { id: number; role: 'user' | 'assistant'; content: string; error?: string }

/** Names and coordinates saved in City Explorer, so the assistant can compare them. */
function savedCities() {
  try {
    const list: unknown = JSON.parse(localStorage.getItem('breathe.compare') ?? '[]')
    if (!Array.isArray(list)) return []
    return (list as Place[])
      .filter(isPlace)
      .slice(0, 4)
      .map(({ name, latitude, longitude }) => ({ name, latitude, longitude }))
  } catch {
    return []
  }
}

export function useChat(place: Place) {
  const [messages, setMessages] = useState<Message[]>([])
  const [busy, setBusy] = useState(false)
  const [available, setAvailable] = useState<boolean | null>(null)
  const controller = useRef<AbortController | null>(null)
  const nextId = useRef(0)

  const [check, setCheck] = useState(0)

  useEffect(() => {
    const probe = new AbortController()
    setAvailable(null)
    apiFetch('/assistant/status', { signal: probe.signal })
      .then(async (r) => {
        if (r.status === 404) return setAvailable(false)
        if (r.ok) setAvailable((await r.json()).configured === true)
      })
      // unreachable: leave unknown, sending will show the real error
      .catch(() => {})
    return () => probe.abort()
  }, [check])

  useEffect(() => () => controller.current?.abort(), [])

  const send = async (text: string) => {
    const history = messages
      .filter((m) => !m.error && m.content)
      .slice(-6)
      .map(({ role, content }) => ({ role, content }))
    const reply: Message = { id: nextId.current + 1, role: 'assistant', content: '' }
    setMessages((list) => [...list, { id: nextId.current, role: 'user', content: text }, reply])
    nextId.current += 2
    setBusy(true)
    controller.current = new AbortController()
    const patch = (change: (m: Message) => Message) =>
      setMessages((list) => list.map((m) => (m.id === reply.id ? change(m) : m)))
    const { name, latitude, longitude } = place
    try {
      await streamChat(
        {
          location: { name, latitude, longitude },
          message: text,
          history,
          compare_with: savedCities(),
        },
        controller.current.signal,
        (token) => patch((m) => ({ ...m, content: m.content + token })),
      )
    } catch (error) {
      if (controller.current.signal.aborted) return
      if (error instanceof ApiError && ['not_available', 'gemini_not_configured'].includes(error.code))
        setAvailable(false)
      patch((m) => ({ ...m, error: error instanceof ApiError ? error.message : 'The reply failed.' }))
    } finally {
      setBusy(false)
    }
  }

  return { messages, busy, available, send, recheck: () => setCheck((n) => n + 1) }
}
