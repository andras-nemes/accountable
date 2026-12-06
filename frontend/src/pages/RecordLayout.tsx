import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import { ApiError } from '../api/client'
import { PageHeader } from '../components/AppShell'
import { ErrorState, Skeleton, SkeletonRows } from '../components/States'

export function Breadcrumb({ to, label }: { to: string; label: string }) {
  return (
    <p className="breadcrumb">
      <Link to={to}>{label}</Link>
    </p>
  )
}

/** The record id in the address, or null when it isn't one (such as /deals/abc). */
export function useRecordId(): number | null {
  const text = useParams().id ?? ''
  return /^[1-9]\d{0,15}$/.test(text) ? Number(text) : null
}

/** What a record page shows for an address that can't be a record: the same as a deleted one. */
export const NOT_A_RECORD = new ApiError(404, "That record doesn't exist. It may have been deleted.")

export function RecordLoading({ section, to }: { section: string; to: string }) {
  return (
    <>
      <PageHeader before={<Breadcrumb to={to} label={section} />} title={<Skeleton width={240} height={26} />} />
      <div className="record-grid">
        <div className="panel">
          <SkeletonRows rows={6} label="Loading" />
        </div>
        <div className="panel">
          <SkeletonRows rows={8} label="Loading" />
        </div>
      </div>
    </>
  )
}

export function RecordError({
  section,
  to,
  error,
  onRetry,
}: {
  section: string
  to: string
  error: unknown
  onRetry: () => void
}) {
  return (
    <>
      <PageHeader before={<Breadcrumb to={to} label={section} />} title={section} />
      <ErrorState error={error} onRetry={onRetry} />
    </>
  )
}

export function Details({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="details">
      {items.map(([term, value]) => (
        <div key={term} style={{ display: 'contents' }}>
          <dt>{term}</dt>
          <dd>
            {value === null || value === undefined || value === '' ? <span className="muted">Not set</span> : value}
          </dd>
        </div>
      ))}
    </dl>
  )
}
