import { useQuery } from '@tanstack/react-query'
import { apiGet } from '../lib/api'
import { cn } from '../lib/cn'

/** Real backend check. Also wakes a sleeping host early. */
export function ServerStatus() {
  const { isSuccess, isError, refetch } = useQuery({
    queryKey: ['health'],
    queryFn: ({ signal }) => apiGet<{ status: string }>('/health', signal),
    retry: 3,
    staleTime: 60_000,
  })
  const label = isSuccess ? 'Server connected' : isError ? 'Server unreachable. Retry' : 'Connecting to server…'
  return (
    <button
      type="button"
      onClick={() => void refetch()}
      className="inline-flex items-center gap-2 text-xs"
    >
      <span
        aria-hidden="true"
        className={cn(
          'size-2 rounded-full',
          isSuccess ? 'bg-emerald-600' : isError ? 'bg-red-600' : 'bg-amber-500',
        )}
      />
      <span role="status">{label}</span>
    </button>
  )
}
