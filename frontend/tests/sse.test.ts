import { afterEach, describe, expect, it, vi } from 'vitest'
import { streamChat } from '../src/features/assistant/sse'

/** Serves the given text pieces as one streamed response. */
function respond(pieces: string[], status = 200) {
  const body = new ReadableStream({
    start(controller) {
      for (const piece of pieces) controller.enqueue(new TextEncoder().encode(piece))
      controller.close()
    },
  })
  vi.stubGlobal('fetch', vi.fn(async () => new Response(body, { status })))
}

async function run() {
  let text = ''
  await streamChat({}, new AbortController().signal, (t) => (text += t))
  return text
}

afterEach(() => vi.unstubAllGlobals())

describe('streamChat', () => {
  it('joins tokens even when events are split across chunks', async () => {
    respond(['event: token\ndata: {"te', 'xt":"Hel"}\n\nevent: token\ndata: {"text":"lo"}\n\n', 'event: done\ndata: {}\n\n'])
    await expect(run()).resolves.toBe('Hello')
  })

  it('surfaces an error event', async () => {
    respond(['event: error\ndata: {"code":"gemini_quota","message":"Limit reached"}\n\n'])
    await expect(run()).rejects.toMatchObject({ code: 'gemini_quota', message: 'Limit reached' })
  })

  it('reports a reply that stops without done', async () => {
    respond(['event: token\ndata: {"text":"partial"}\n\n'])
    await expect(run()).rejects.toMatchObject({ code: 'interrupted' })
  })

  it('treats a missing route as unavailable', async () => {
    respond([], 404)
    await expect(run()).rejects.toMatchObject({ code: 'not_available' })
  })
})
