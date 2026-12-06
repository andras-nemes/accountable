import type { Dashboard } from '../../api/types'
import { ChartFrame } from '../../components/ChartFrame'
import { formatMoney, formatNumber } from '../../lib/format'
import { STAGE_COLORS } from '../../lib/stages'

/** Open pipeline by stage: each stage's value and expected revenue, as a pair of bars. */
export function StageBreakdown({ stages }: { stages: Dashboard['stages'] }) {
  const top = Math.max(1, ...stages.map((s) => s.value))
  const summary = `Open pipeline by stage. ${stages
    .map(
      (s) => `${s.label}: ${formatNumber(s.count)} deals, ${formatMoney(s.value)}, expected ${formatMoney(s.expected)}`,
    )
    .join('. ')}.`
  return (
    <div className="breakdown">
      <ChartFrame
        summary={summary}
        caption="Open pipeline by stage"
        columns={['Stage', 'Deals', 'Value', 'Expected revenue']}
        rows={stages.map((s) => [s.label, s.count, formatMoney(s.value), formatMoney(s.expected)])}
      >
        <div className="flow">
          {stages.map((s) => (
            <div className="blk" key={s.stage} data-testid={`stage-${s.stage}`}>
              <p className="nm">
                <i className="dot" style={{ background: STAGE_COLORS[s.stage].onDark }} />
                {s.label}
                <span>{formatNumber(s.count)}</span>
              </p>
              <p className="v">{formatMoney(s.value)}</p>
              <p className="e">
                Expected <b>{formatMoney(s.expected)}</b>
              </p>
              <div className="tower">
                <i style={{ height: `${Math.max(2, (s.value / top) * 100)}%`, background: 'rgba(205,216,219,.2)' }} />
                <i
                  style={{
                    height: `${Math.max(2, (s.expected / top) * 100)}%`,
                    background: STAGE_COLORS[s.stage].onDark,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </ChartFrame>
      <div className="hero-key">
        <span>
          <i style={{ background: 'rgba(205,216,219,.35)' }} />
          Value
        </span>
        <span>
          <i style={{ background: 'linear-gradient(90deg,#06D6A0 25%,#FFC145 25% 50%,#F78C6B 50% 75%,#3FB6DD 75%)' }} />
          Expected revenue
        </span>
      </div>
    </div>
  )
}
