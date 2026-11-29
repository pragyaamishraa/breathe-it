import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { LocationProvider } from '../features/location/LocationContext'
import { MotionProvider } from '../motion/MotionProvider'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 15 * 60_000, retry: 1, refetchOnWindowFocus: false },
  },
})

export function Providers({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <MotionProvider>
        <LocationProvider>{children}</LocationProvider>
      </MotionProvider>
    </QueryClientProvider>
  )
}
