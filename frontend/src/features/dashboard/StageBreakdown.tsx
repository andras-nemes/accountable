import type { Dashboard } from '../../api/types'
import { ChartFrame } from '../../components/ChartFrame'
import { formatMoney, formatNumber } from '../../lib/format'
import { OPEN_STAGES, STAGE_COLORS } from '../../lib/stages'

/** The key's swatch for expected revenue: a stripe of the four open stages' colours. */
const EXPECTED_KEY = `linear-gradient(90deg, ${OPEN_STAGES.map(
  (s, i) => `${STAGE_COLORS[s].onHero} ${i * 25}% ${(i + 1) * 25}%`,
).join(', ')})`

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
                <i className="dot" style={{ background: STAGE_COLORS[s.stage].onHero }} />
                {s.label}
                <span>{formatNumber(s.count)}</span>
              </p>
              <p className="v">{formatMoney(s.value)}</p>
              <p className="e">
                Expected <b>{formatMoney(s.expected)}</b>
              </p>
              <div className="tower">
                <i style={{ height: `${Math.max(2, (s.value / top) * 100)}%`, background: 'var(--hero-bar)' }} />
                <i
                  style={{
                    height: `${Math.max(2, (s.expected / top) * 100)}%`,
                    background: STAGE_COLORS[s.stage].onHero,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </ChartFrame>
      <div className="hero-key">
        <span>
          <i style={{ background: 'var(--hero-key)' }} />
          Value
        </span>
        <span>
          <i style={{ background: EXPECTED_KEY }} />
          Expected revenue
        </span>
      </div>
    </div>
  )
}
