import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card } from './Card'

type Props = { icon: LucideIcon; title: string; message: string; action?: ReactNode }

export function EmptyState({ icon: Icon, title, message, action }: Props) {
  return (
    <Card className="flex flex-col items-center gap-3 py-12 text-center">
      <span className="rounded-full bg-lavender-soft p-4 text-mauve">
        <Icon aria-hidden="true" />
      </span>
      <h2 className="text-2xl">{title}</h2>
      <p className="max-w-md text-sm leading-relaxed">{message}</p>
      {action}
    </Card>
  )
}
