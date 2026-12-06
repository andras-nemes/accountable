import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { Dashboard } from '../../api/types'
import { ChartFrame } from '../../components/ChartFrame'
import { EmptyState } from '../../components/States'
import { formatMonth, formatMonthYear, formatMoney, formatMoneyCompact } from '../../lib/format'

/** Revenue won by month over the last 12 months, with this month marked "so far". */
export function RevenueChart({ months, revenue }: { months: Dashboard['months']; revenue: Dashboard['revenue'] }) {
  const last = months.length - 1
  const data = months.map((m, i) => ({
    label: formatMonth(m.month),
    value: m.value,
    done: i < last ? m.value : undefined,
    sofar: i >= last - 1 ? m.value : undefined,
  }))
  const best = revenue.best_month
  const bestLabel = best ? formatMonth(best.month) : null
  const currentLabel = data[last]?.label
  const summary = `Revenue won by month, last 12 months: ${formatMoney(revenue.total)} in all. ${
    best ? `Best month ${formatMonthYear(best.month)} with ${formatMoney(best.value)}. ` : ''
  }This month so far ${formatMoney(revenue.this_month)}.`
  return (
    <section className="panel s7" aria-labelledby="revenue-heading">
      <h2 id="revenue-heading">
        Revenue won by month <small>Last 12 months</small>
      </h2>
      <div className="figs">
        <div>
          <p className="k">Last 12 months</p>
          <p className="v" data-testid="revenue-total">
            {formatMoney(revenue.total)}
          </p>
        </div>
        <div>
          <p className="k">This month so far</p>
          <p className="v" data-testid="revenue-this-month">
            {formatMoney(revenue.this_month)}
          </p>
        </div>
        <div>
          <p className="k">Best month</p>
          <p className="v" data-testid="revenue-best">
            {best ? formatMoney(best.value) : '–'}
          </p>
        </div>
      </div>
      {revenue.total === 0 ? (
        <EmptyState>No deals won in the last 12 months yet. Won deals show here by the month they closed.</EmptyState>
      ) : (
        <ChartFrame
          summary={summary}
          caption="Revenue won by month"
          columns={['Month', 'Revenue won']}
          rows={months.map((m) => [`${formatMonthYear(m.month)}${m.current ? ' (so far)' : ''}`, formatMoney(m.value)])}
        >
          <div className="chart-box" style={{ height: 236 }} data-testid="revenue-chart">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={{ top: 12, right: 28, bottom: 0, left: 0 }} accessibilityLayer={false}>
                <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: 'var(--chart-tick)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                />
                <YAxis
                  width={56}
                  domain={[0, (max: number) => Math.ceil((max * 1.25) / 1000) * 1000]}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v: number) => formatMoneyCompact(v)}
                  tick={{ fill: 'var(--chart-tick)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                />
                <Tooltip
                  formatter={(v) => [formatMoney(Number(v)), 'Revenue won']}
                  contentStyle={{
                    borderRadius: 10,
                    border: 0,
                    background: 'var(--tooltip-bg)',
                    color: 'var(--tooltip-ink)',
                    fontFamily: 'JetBrains Mono',
                    fontSize: 12,
                  }}
                  itemStyle={{ color: 'var(--tooltip-ink)' }}
                  labelStyle={{ color: 'var(--tooltip-label)' }}
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="none"
                  fill="var(--chart-line)"
                  fillOpacity={0.05}
                  isAnimationActive={false}
                  tooltipType="none"
                />
                <Line
                  type="monotone"
                  dataKey="done"
                  stroke="var(--chart-line)"
                  strokeWidth={2.25}
                  dot={false}
                  isAnimationActive={false}
                  connectNulls={false}
                />
                {best && bestLabel && (
                  <>
                    <ReferenceLine x={bestLabel} stroke="var(--chart-line)" strokeDasharray="2 3" />
                    <ReferenceDot
                      x={bestLabel}
                      y={best.value}
                      r={4.5}
                      fill="var(--chart-line)"
                      stroke="var(--chart-dot-ring)"
                      strokeWidth={2}
                      label={(props: { viewBox?: { x?: number; y?: number } }) => (
                        <Callout
                          x={props.viewBox?.x ?? 0}
                          y={props.viewBox?.y ?? 0}
                          text={`${bestLabel} ${formatMoney(best.value)}`}
                        />
                      )}
                    />
                  </>
                )}
                {currentLabel && (
                  <ReferenceDot
                    x={currentLabel}
                    y={data[last].value}
                    r={0}
                    label={{
                      value: 'so far',
                      position: 'top',
                      offset: 10,
                      fill: 'var(--chart-tick)',
                      fontSize: 11,
                      fontFamily: 'JetBrains Mono',
                    }}
                  />
                )}
                <Line
                  type="monotone"
                  dataKey="sofar"
                  stroke="var(--chart-line)"
                  strokeWidth={2.25}
                  strokeDasharray="5 5"
                  dot={{ r: 3.5, fill: 'var(--chart-line)' }}
                  isAnimationActive={false}
                  tooltipType="none"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </ChartFrame>
      )}
    </section>
  )
}

/** The best month's figure, in a Midnight label above its point. */
function Callout({ x, y, text }: { x: number; y: number; text: string }) {
  const width = text.length * 7.4 + 16
  return (
    <g transform={`translate(${x - width / 2}, ${y - 36})`}>
      <rect width={width} height={22} rx={6} fill="var(--callout-bg)" />
      <text
        x={width / 2}
        y={15}
        textAnchor="middle"
        fill="var(--callout-ink)"
        fontSize={12}
        fontWeight={600}
        fontFamily="JetBrains Mono"
      >
        {text}
      </text>
    </g>
  )
}
