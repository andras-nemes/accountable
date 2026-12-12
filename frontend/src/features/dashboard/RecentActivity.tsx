import { Link } from 'react-router'
import type { TimelineEntry } from '../../api/types'
import { EmptyState } from '../../components/States'
import { formatWhen } from '../../lib/format'
import { STAGE_COLORS, TYPE_LABELS } from '../../lib/stages'
import { localToday } from '../../lib/today'

const TYPE_COLORS = { call: 'var(--green)', email: 'var(--marigold)', note: 'var(--coral)' }

/** The 10 newest activities and stage changes, each linked to its record. */
export function RecentActivity({ entries }: { entries: TimelineEntry[] }) {
  const today = localToday()
  return (
    <section className="panel s4 lower" aria-labelledby="recent-heading">
      <h2 id="recent-heading">
        Recent activity <small>Newest first</small>
      </h2>
      {entries.length === 0 ? (
        <EmptyState>Nothing yet. Activities and stage changes show here as they happen.</EmptyState>
      ) : (
        <ol className="feed" data-testid="recent-activity">
          {entries.map((e) => {
            const color = e.kind === 'stage_change' ? STAGE_COLORS[e.to_stage].fill : TYPE_COLORS[e.type]
            const to = e.deal ? `/deals/${e.deal.id}` : e.contact ? `/contacts/${e.contact.id}` : null
            const on = [e.deal?.name, e.contact?.name].filter(Boolean).join(' · ')
            return (
              <li className="fe" key={`${e.kind}-${e.id}`}>
                <i className="dot" style={{ background: color }} aria-hidden="true" />
                <div>
                  <p>
                    {e.kind === 'activity' && <span className="sr-only">{TYPE_LABELS[e.type]}: </span>}
                    {e.description}
                  </p>
                  {(to || e.kind === 'activity') && (
                    <p className="s">
                      {to && <Link to={to}>{on}</Link>}
                      {to && e.kind === 'activity' && ' · '}
                      {e.kind === 'activity' && <>by {e.created_by.name}</>}
                    </p>
                  )}
                </div>
                <time dateTime={e.at}>{formatWhen(e.at, today)}</time>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
