import { Link } from 'react-router'
import type { DealBrief } from '../api/types'
import { LateLabel, StageBadge } from '../components/Badges'
import { formatDate, formatMoney } from '../lib/format'

/** A short list of deals on a record's page. */
export function DealList({ deals }: { deals: DealBrief[] }) {
  return (
    <ul className="link-list">
      {deals.map((deal) => (
        <li key={deal.id}>
          <div>
            <Link to={`/deals/${deal.id}`}>{deal.name}</Link>
            <div className="s">
              {deal.close_date ? `Closes ${formatDate(deal.close_date)}` : 'No close date'} {deal.late && <LateLabel />}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <span className="num">{formatMoney(deal.value)}</span>
            <StageBadge stage={deal.stage} />
          </div>
        </li>
      ))}
    </ul>
  )
}
