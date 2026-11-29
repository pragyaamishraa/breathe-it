/**
 * Client for POST /assistant/chat (server-sent events):
 *   event: token  data: {"text": "..."}
 *   event: done   data: {}
 *   event: error  data: {"code": "...", "message": "..."}
 */
import { ApiError, apiFetch, toApiError } from '../../lib/api'

const PATH = '/assistant/chat'

export async function streamChat(body: unknown, signal: AbortSignal, onText: (text: string) => void) {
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
