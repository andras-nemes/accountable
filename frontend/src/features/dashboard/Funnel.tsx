import type { Dashboard } from '../../api/types'
import { ChartFrame } from '../../components/ChartFrame'
import { EmptyState } from '../../components/States'
import { formatMoney, formatPercent } from '../../lib/format'
import { STAGE_COLORS } from '../../lib/stages'

/** The value reaching each stage, from New to Won, for deals created in the last 12 months. */
export function Funnel({ funnel }: { funnel: Dashboard['funnel'] }) {
  const first = funnel[0]?.value ?? 0
  const summary = `Sales funnel, deals created in the last 12 months: ${funnel
    .map((s) => `${s.label} ${formatMoney(s.value)} (${formatPercent(s.share)})`)
    .join(', ')}.`
  return (
    <section className="panel s4 lower" aria-labelledby="funnel-heading">
      <h2 id="funnel-heading">
        Sales funnel <small>Value reaching each stage</small>
      </h2>
      {first === 0 ? (
        <EmptyState>No deals created in the last 12 months yet.</EmptyState>
      ) : (
        <ChartFrame
          summary={summary}
          caption="Sales funnel"
          columns={['Stage', 'Value reaching it', 'Share of New']}
          rows={funnel.map((s) => [s.label, formatMoney(s.value), formatPercent(s.share)])}
        >
          <div className="hfun" data-testid="funnel">
            {funnel.map((s) => (
              <div className="r" key={s.stage}>
                <span>{s.label}</span>
                <span className="t">
                  <i
                    style={{
                      width: `${Math.max(s.share * 100, 14)}%`,
                      // Small text on a bar: Cerulean uses its darker shade so white text meets 4.5:1.
                      background: s.stage === 'negotiation' ? STAGE_COLORS[s.stage].text : STAGE_COLORS[s.stage].fill,
                      color: STAGE_COLORS[s.stage].onFill,
                    }}
                  >
                    {formatMoney(s.value)}
                  </i>
                </span>
                <span className="p">{formatPercent(s.share)}</span>
              </div>
            ))}
          </div>
        </ChartFrame>
      )}
    </section>
  )
}
