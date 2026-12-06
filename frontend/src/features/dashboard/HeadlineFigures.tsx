import type { Dashboard } from '../../api/types'
import { formatMoney, formatNumber } from '../../lib/format'

/** The Midnight panel's main figures: open pipeline, expected revenue, open deals and how many are late. */
export function HeadlineFigures({ headline }: { headline: Dashboard['headline'] }) {
  return (
    <div className="headline">
      <p className="k">Open pipeline</p>
      <p className="big" data-testid="headline-open-value">
        {formatMoney(headline.open_value)}
      </p>
      <p className="k">Expected revenue</p>
      <p className="mid" data-testid="headline-expected">
        {formatMoney(headline.expected)}
      </p>
      <p className="meta">
        <span>
          <b data-testid="headline-open-count">{formatNumber(headline.open_count)}</b> open{' '}
          {headline.open_count === 1 ? 'deal' : 'deals'}
        </span>
        {headline.late_count > 0 && (
          <span className="late">
            <b data-testid="headline-late">{formatNumber(headline.late_count)}</b> running late
          </span>
        )}
      </p>
    </div>
  )
}
