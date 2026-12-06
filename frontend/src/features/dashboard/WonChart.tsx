import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Dashboard } from '../../api/types'
import { ChartFrame } from '../../components/ChartFrame'
import { formatMoney, formatMonth, formatMonthYear, formatNumber, formatPercent } from '../../lib/format'

/** Deals won by month, with the win rate and the average deal. */
export function WonChart({ months, won }: { months: Dashboard['months']; won: Dashboard['deals_won'] }) {
  const data = months.map((m) => ({
    label: formatMonth(m.month, undefined, 'narrow'),
    month: formatMonth(m.month),
    count: m.count,
    current: m.current,
  }))
  const summary = `Deals won by month, last 12 months: ${formatNumber(won.count)} in all${
    won.win_rate !== null ? `, a win rate of ${formatPercent(won.win_rate)}` : ''
  }. ${months.map((m) => `${formatMonth(m.month)} ${m.count}`).join(', ')}.`
  return (
    <section className="panel s5" aria-labelledby="won-heading">
      <h2 id="won-heading">
        Deals won by month <small>Last 12 months</small>
      </h2>
      <div className="figs">
        <div>
          <p className="k">Deals won</p>
          <p className="v" data-testid="won-count">
            {formatNumber(won.count)}
          </p>
        </div>
        <div>
          <p className="k">Win rate</p>
          <p className="v" data-testid="win-rate">
            {won.win_rate === null ? '–' : formatPercent(won.win_rate)}
          </p>
        </div>
        <div>
          <p className="k">Average deal</p>
          <p className="v" data-testid="average-deal">
            {won.average === null ? '–' : formatMoney(won.average)}
          </p>
        </div>
      </div>
      <ChartFrame
        summary={summary}
        caption="Deals won by month"
        columns={['Month', 'Deals won']}
        rows={months.map((m) => [`${formatMonthYear(m.month)}${m.current ? ' (so far)' : ''}`, m.count])}
      >
        <div className="chart-box" style={{ height: 236 }} data-testid="won-chart">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 20, right: 4, bottom: 0, left: -18 }} accessibilityLayer={false}>
              <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tick={{ fill: 'var(--chart-tick)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
              />
              <YAxis
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                tick={{ fill: 'var(--chart-tick)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
              />
              <Tooltip
                cursor={{ fill: 'var(--chart-cursor)' }}
                labelFormatter={(_l, payload) => (payload?.[0]?.payload as { month?: string })?.month ?? ''}
                formatter={(v) => [formatNumber(Number(v)), 'Deals won']}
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
              <Bar dataKey="count" radius={[5, 5, 2, 2]} isAnimationActive={false}>
                {data.map((d) => (
                  <Cell key={d.month} fill={d.current ? 'var(--chart-bar-current)' : 'var(--chart-bar)'} />
                ))}
                <LabelList
                  dataKey="count"
                  position="top"
                  style={{ fill: 'var(--chart-label)', fontSize: 11, fontFamily: 'JetBrains Mono' }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartFrame>
    </section>
  )
}
