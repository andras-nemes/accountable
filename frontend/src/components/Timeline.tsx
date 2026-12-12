import { useState } from 'react'
import { Link } from 'react-router'
import { useSaveRecord } from '../api/queries'
import type { Activity, ActivityEntry, Ref, TimelineEntry } from '../api/types'
import { formatDateTime } from '../lib/format'
import { STAGE_COLORS, TYPE_LABELS } from '../lib/stages'
import { localToday } from '../lib/today'
import { ActivityForm } from './ActivityForm'
import { DueLabel } from './Badges'
import { ConfirmDelete } from './ConfirmDelete'
import { FollowUpCheckbox } from './FollowUpCheckbox'
import { Icon } from './Icon'
import { RecordDialog } from './RecordDialog'
import { EmptyState } from './States'

/** A record's activities and stage changes, newest first. */
export function Timeline({
  entries,
  current,
}: {
  entries: TimelineEntry[]
  /** The page it's on: links to this record aren't shown. */
  current: { kind: 'contact' | 'deal'; id: number }
}) {
  const [editing, setEditing] = useState<ActivityEntry | null>(null)
  const [deleting, setDeleting] = useState<ActivityEntry | null>(null)
  const save = useSaveRecord<Activity>('activities')
  const today = localToday()

  if (entries.length === 0) {
    return <EmptyState>No activities yet. Log a call, email or note to start the timeline.</EmptyState>
  }

  const otherLinks = (entry: TimelineEntry) => {
    const links: { to: string; ref: Ref }[] = []
    if (entry.deal && !(current.kind === 'deal' && entry.deal.id === current.id))
      links.push({ to: `/deals/${entry.deal.id}`, ref: entry.deal })
    if (entry.kind === 'activity' && entry.contact && !(current.kind === 'contact' && entry.contact.id === current.id))
      links.push({ to: `/contacts/${entry.contact.id}`, ref: entry.contact })
    return links
  }

  return (
    <>
      <ol className="timeline" aria-label="Timeline, newest first">
        {entries.map((entry) => (
          <li key={`${entry.kind}-${entry.id}`} className={`entry ${entry.kind}`}>
            <span
              className="entry-icon"
              aria-hidden="true"
              style={
                entry.kind === 'stage_change'
                  ? { background: STAGE_COLORS[entry.to_stage].tint, color: STAGE_COLORS[entry.to_stage].text }
                  : undefined
              }
            >
              <Icon name={entry.kind === 'stage_change' ? 'stage' : entry.type} small />
            </span>
            <div className="entry-body">
              <p className="entry-text">
                {entry.kind === 'activity' && <span className="sr-only">{TYPE_LABELS[entry.type]}: </span>}
                {entry.description}
              </p>
              <p className="entry-meta">
                {entry.kind === 'activity' ? TYPE_LABELS[entry.type] : 'Stage change'} ·{' '}
                <time dateTime={entry.at}>{formatDateTime(entry.at)}</time>
                {entry.kind === 'activity' && <> · by {entry.created_by.name}</>}
                {otherLinks(entry).map((link) => (
                  <span key={link.to}>
                    {' · '}
                    <Link to={link.to}>{link.ref.name}</Link>
                  </span>
                ))}
              </p>
              {entry.kind === 'activity' && entry.follow_up_date && (
                <div className="entry-follow-up">
                  {!entry.done && <DueLabel date={entry.follow_up_date} today={today} />}
                  <FollowUpCheckbox id={entry.id} done={entry.done} description={entry.description} />
                </div>
              )}
            </div>
            {entry.kind === 'activity' && (
              <div className="entry-actions">
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Edit activity: ${entry.description}`}
                  onClick={() => setEditing(entry)}
                >
                  <Icon name="edit" small />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={`Delete activity: ${entry.description}`}
                  onClick={() => setDeleting(entry)}
                >
                  <Icon name="trash" small />
                </button>
              </div>
            )}
          </li>
        ))}
      </ol>
      <RecordDialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)} title="Edit activity">
        {editing && (
          <ActivityForm
            record={editing}
            onCancel={() => setEditing(null)}
            onSave={async (payload) => {
              await save.mutateAsync({ id: editing.id, data: { ...payload } })
              setEditing(null)
            }}
          />
        )}
      </RecordDialog>
      {deleting && (
        <ConfirmDelete
          kind="activities"
          id={deleting.id}
          name={deleting.description}
          open
          onOpenChange={(open) => !open && setDeleting(null)}
        />
      )}
    </>
  )
}
