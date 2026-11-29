import { CloudOff } from 'lucide-react'
import { Button } from './Button'
import { EmptyState } from './EmptyState'

type Props = { title?: string; message: string; onRetry?: () => void }

export function ErrorState({ title = 'Something went wrong', message, onRetry }: Props) {
  return (
    <div role="alert">
      <EmptyState
        icon={CloudOff}
        title={title}
        message={message}
        action={onRetry && <Button onClick={onRetry}>Try again</Button>}
      />
    </div>
  )
}
