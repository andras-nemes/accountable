import type { ContactStatus, Stage } from '../api/types'
import { daysBetween, formatDate } from '../lib/format'
import { STAGE_COLORS, STAGE_LABELS, STATUS_LABELS } from '../lib/stages'

export function StageBadge({ stage }: { stage: Stage }) {
  const colors = STAGE_COLORS[stage]
  return (
    <span className="badge" style={{ background: colors.tint, color: colors.text }}>
      <span className="dot" style={{ background: colors.fill }} aria-hidden="true" />
      {STAGE_LABELS[stage]}
    </span>
  )
}

const STATUS_STYLE: Record<ContactStatus, { background: string; color: string }> = {
  lead: { background: 'var(--marigold-tint)', color: 'var(--marigold-t)' },
  qualified: { background: 'var(--cerulean-tint)', color: 'var(--cerulean-t)' },
  customer: { background: 'var(--green-tint)', color: 'var(--green-t)' },
}

export function StatusBadge({ status }: { status: ContactStatus }) {
  return (
    <span className="badge" style={STATUS_STYLE[status]}>
      {STATUS_LABELS[status]}
    </span>
  )
}

/** Raspberry "Late" label. Late is said in words as well as colour. */
export function LateLabel({
  closeDate,
  today,
  long = false,
}: {
  closeDate?: string | null
  today?: string
  long?: boolean
}) {
  if (long && closeDate && today) {
    const days = daysBetween(closeDate, today)
    return (
      <span className="late-label">
        Late by {days} {days === 1 ? 'day' : 'days'}
      </span>
    )
  }
  return <span className="late-label">Late</span>
}

export function DueLabel({ date, today }: { date: string; today: string }) {
  if (date < today) return <span className="late-label">Overdue · {formatDate(date, undefined, false)}</span>
  if (date === today)
    return (
      <span
        className="badge"
        style={{ background: 'var(--marigold-tint)', color: 'var(--marigold-t)', padding: '1px 7px', borderRadius: 6 }}
      >
        Due today
      </span>
    )
  return (
    <span className="muted" style={{ fontSize: 12 }}>
      Follow up {formatDate(date, undefined, false)}
    </span>
  )
}
