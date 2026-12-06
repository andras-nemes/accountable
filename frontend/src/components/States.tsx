import type { ReactNode } from 'react'
import { ApiError, errorMessage } from '../api/client'

export function EmptyState({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="empty-state">
      {title && <strong>{title}</strong>}
      {children}
    </div>
  )
}

/** Shown when loading fails, with Try again. */
export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const offline = error instanceof ApiError && error.offline
  const notFound = error instanceof ApiError && error.status === 404
  return (
    <div className="error-state" role="alert">
      <h2>{offline ? "Can't reach Accountable" : notFound ? 'Not found' : 'Something went wrong'}</h2>
      <p>{offline ? 'Is it running? Start it with npm run dev, then try again.' : errorMessage(error)}</p>
      {onRetry && !notFound && (
        <button type="button" className="btn on-page" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  )
}

/** A quiet placeholder while data loads. */
export function Skeleton({
  width = '100%',
  height = 14,
  style,
}: {
  width?: number | string
  height?: number
  style?: React.CSSProperties
}) {
  return <span className="skeleton" aria-hidden="true" style={{ display: 'block', width, height, ...style }} />
}

export function SkeletonRows({ rows = 5, label = 'Loading' }: { rows?: number; label?: string }) {
  return (
    <div role="status" aria-label={label} style={{ display: 'grid', gap: 12, padding: '8px 0' }}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} width={`${90 - (i % 3) * 15}%`} />
      ))}
    </div>
  )
}
