import { Info, TriangleAlert } from 'lucide-react'
import type { Meta } from '../../lib/types'

const fetched = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })

/** Warns when we are showing older data, either from the server cache or this browser. */
export function Freshness({ meta, refreshFailed, onRetry }: { meta: Meta; refreshFailed: boolean; onRetry: () => void }) {
  if (!meta.stale && !refreshFailed) return null
  return (
    <div role="status" className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-600/30 bg-amber-50 p-4 text-sm">
      <TriangleAlert aria-hidden="true" className="size-4 text-amber-700" />
      <span>Showing older data fetched at {fetched(meta.fetched_at)} (your time). The latest update failed.</span>
      <button type="button" onClick={onRetry} className="cursor-pointer font-semibold underline">Retry</button>
    </div>
  )
}

export function SourceNote({ meta }: { meta: Meta }) {
  return (
    <p className="flex gap-2 text-xs leading-relaxed">
      <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-mauve" />
      <span>
        {meta.disclaimer} Source: {meta.source}. Fetched {fetched(meta.fetched_at)} your time; place
        times are {meta.timezone}.
      </span>
    </p>
  )
}
