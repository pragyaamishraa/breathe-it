import { Compass } from 'lucide-react'
import { ButtonLink } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'

export function NotFoundPage() {
  return (
    <EmptyState
      icon={Compass}
      title="Page not found"
      message="That address doesn't lead anywhere."
      action={<ButtonLink to="/">Back home</ButtonLink>}
    />
  )
}
