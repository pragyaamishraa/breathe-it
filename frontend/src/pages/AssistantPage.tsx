import { ArrowUp, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ButtonLink, Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Chip } from '../components/ui/Chip'
import { PageHeader } from '../components/ui/PageHeader'
import { MessageBubble } from '../features/assistant/MessageBubble'
import { useChat } from '../features/assistant/useChat'
import { LocationBar } from '../features/location/LocationBar'
import { useLocationContext } from '../features/location/LocationContext'
import { placeKey } from '../features/location/places'
import type { Place } from '../lib/types'

const PROMPTS = ['Is it a good time for a walk?', 'What does PM2.5 mean?', 'How will tomorrow look?']

function Chat({ place }: { place: Place }) {
  const { messages, busy, available, send, recheck } = useChat(place)
  const [text, setText] = useState('')
  const end = useRef<HTMLDivElement>(null)
  const off = available === false

  useEffect(() => {
    if (messages.length) end.current?.scrollIntoView({ block: 'nearest' })
  }, [messages])

  const submit = (value: string) => {
    if (!value.trim() || busy || off) return
    setText('')
    void send(value.trim())
  }

  return (
    <Card className="flex min-h-[26rem] flex-col gap-4">
      {off && (
        <div role="status" className="flex flex-wrap items-center gap-3 rounded-2xl bg-blush-soft p-4 text-sm">
          <span className="flex-1">AI assistant unavailable: it isn't set up on the server. Air data, forecast and planner work without it.</span>
          <Button variant="secondary" onClick={recheck}>Check again</Button>
          <ButtonLink to="/dashboard" variant="secondary">View air data</ButtonLink>
        </div>
      )}
      {available === null && (
        <p role="status" className="text-xs">Checking the assistant…</p>
      )}
      <div className="max-h-[50dvh] flex-1 overflow-y-auto" aria-live="polite">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-4 py-8 text-center">
            <Sparkles aria-hidden="true" className="size-8 text-mauve" />
            <p className="font-display text-2xl">Ask about the air in {place.name}</p>
            <div className="flex flex-wrap justify-center gap-2">
              {PROMPTS.map((p) => <Chip key={p} disabled={off} onClick={() => submit(p)}>{p}</Chip>)}
            </div>
          </div>
        ) : (
          <ul className="space-y-3">
            {messages.map((m, i) => (
              <MessageBubble
                key={m.id}
                message={m}
                pending={busy && i === messages.length - 1}
                onRetry={!off && !busy && i === messages.length - 1 ? () => submit(messages[i - 1].content) : undefined}
              />
            ))}
          </ul>
        )}
        <div ref={end} />
      </div>
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); submit(text) }}>
        <label className="flex-1">
          <span className="sr-only">Your question</span>
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} disabled={off} placeholder={off ? 'Chat is unavailable' : 'Ask a question…'} className="min-h-11 w-full rounded-full border border-coffee/15 bg-ivory px-5 text-sm disabled:opacity-60" />
        </label>
        <Button type="submit" aria-label="Send" disabled={busy || off || !text.trim()} className="w-11 px-0">
          <ArrowUp aria-hidden="true" className="size-4" />
        </Button>
      </form>
      <p className="text-xs">AI answers can be wrong and are not medical advice.</p>
    </Card>
  )
}

export function AssistantPage() {
  const { place } = useLocationContext()
  return (
    <div className="space-y-6">
      <PageHeader title="AI Assistant" intro="Questions about air quality, answered using the data for your chosen place." />
      <LocationBar />
      {/* a new place starts a new conversation */}
      <Chat key={placeKey(place)} place={place} />
    </div>
  )
}
