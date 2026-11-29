/**
 * Client for POST /assistant/chat (server-sent events). Contract for the backend:
 *   event: token  data: {"text": "..."}
 *   event: done   data: {}
 *   event: error  data: {"code": "...", "message": "..."}
 */
import { useEffect, useRef, useState } from 'react'
import { ApiError, apiFetch, toApiError } from '../../lib/api'
import type { Place } from '../../lib/types'

export type Message = { id: number; role: 'user' | 'assistant'; content: string; error?: string }

const PATH = '/assistant/chat'

async function stream(body: unknown, signal: AbortSignal, onText: (text: string) => void) {
  const response = await apiFetch(PATH, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify(body),
    signal,
  })
  if (response.status === 404) throw new ApiError('not_available', 'The AI assistant is not available yet.')
  if (!response.ok || !response.body) throw await toApiError(response)

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer = (buffer + value).replace(/\r\n/g, '\n')
    const events = buffer.split('\n\n')
    buffer = events.pop() ?? ''
    for (const block of events) {
      const name = /^event: ?(.*)$/m.exec(block)?.[1]
      const raw = [...block.matchAll(/^data: ?(.*)$/gm)].map((m) => m[1]).join('\n')
      if (name === 'done') return
      if (!raw) continue
      const data = JSON.parse(raw)
      if (name === 'error') throw new ApiError(data.code, data.message)
      if (name === 'token') onText(data.text)
    }
  }
  throw new ApiError('interrupted', 'The reply was cut off.')
}

export function useChat(place: Place) {
  const [messages, setMessages] = useState<Message[]>([])
  const [busy, setBusy] = useState(false)
  const [available, setAvailable] = useState<boolean | null>(null)
  const controller = useRef<AbortController | null>(null)
  const nextId = useRef(0)

  useEffect(() => {
    const probe = new AbortController()
    // GET on a POST-only route answers 405; a missing route answers 404
    apiFetch(PATH, { signal: probe.signal })
      .then((r) => setAvailable(r.status !== 404))
      .catch(() => {})
    return () => {
      probe.abort()
      controller.current?.abort()
    }
  }, [])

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
      await stream(
        { location: { name, latitude, longitude }, message: text, history },
        controller.current.signal,
        (token) => patch((m) => ({ ...m, content: m.content + token })),
      )
    } catch (error) {
      if (controller.current.signal.aborted) return
      if (error instanceof ApiError && error.code === 'not_available') setAvailable(false)
      patch((m) => ({ ...m, error: error instanceof ApiError ? error.message : 'The reply failed.' }))
    } finally {
      setBusy(false)
    }
  }
  const recheck = async () => {
  setAvailable(null)

  try {
    const response = await apiFetch(PATH)
    setAvailable(response.status !== 404)
  } catch {
    setAvailable(false)
  }
}
  return { messages, busy, available, send, recheck }
}
