import { motion } from 'framer-motion'
import { cn } from '../../lib/cn'
import { springs } from '../../motion/springs'
import type { Message } from './useChat'

function Typing() {
  return (
    <span role="status" aria-label="Assistant is typing" className="flex gap-1 py-2">
      {[0, 1, 2].map((i) => (
        <motion.span key={i} className="size-2 rounded-full bg-mauve" animate={{ opacity: [0.3, 1, 0.3], y: [0, -3, 0] }} transition={{ duration: 1, repeat: Infinity, delay: i * 0.15 }} />
      ))}
    </span>
  )
}

export function MessageBubble({ message, pending, onRetry }: { message: Message; pending: boolean; onRetry?: () => void }) {
  const mine = message.role === 'user'
  return (
    <motion.li initial={{ opacity: 0, y: 14, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={springs.snappy} className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
      <div className={cn('max-w-[85%] whitespace-pre-wrap break-words rounded-3xl px-4 py-3 text-sm leading-relaxed', mine ? 'rounded-br-md bg-coffee text-cream' : 'rounded-bl-md bg-lavender-soft')}>
        {message.content}
        {pending && !message.content && <Typing />}
        {message.error && (
          <p role="alert" className="font-semibold">
            {message.error}{' '}
            {onRetry && <button type="button" onClick={onRetry} className="cursor-pointer underline">Try again</button>}
          </p>
        )}
      </div>
    </motion.li>
  )
}
