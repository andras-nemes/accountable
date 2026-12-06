import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { makeDashboard } from './fixture'
import { Funnel } from './Funnel'
import { RevenueChart } from './RevenueChart'
import { StageBreakdown } from './StageBreakdown'
import { WonChart } from './WonChart'

describe('the dashboard charts', () => {
  it('revenue: shows its figures, has an accessible name and a table of the months', () => {
    const d = makeDashboard()
    render(<RevenueChart months={d.months} revenue={d.revenue} />)
    expect(screen.getByTestId('revenue-total')).toHaveTextContent('$78,000')
    expect(screen.getByTestId('revenue-this-month')).toHaveTextContent('$12,000')
    expect(screen.getByTestId('revenue-best')).toHaveTextContent('$12,000')
    expect(
      screen.getByRole('img', { name: /^Revenue won by month, last 12 months: \$78,000 in all/ }),
    ).toBeInTheDocument()
    const table = screen.getByRole('table', { name: 'Revenue won by month' })
    const rows = within(table).getAllByRole('row')
    expect(rows).toHaveLength(13)
    expect(rows[12]).toHaveTextContent(/December 2026 \(so far\)\$12,000/)
  })

  it('revenue: says so when nothing was won', () => {
    const d = makeDashboard()
    render(
      <RevenueChart
        months={d.months.map((m) => ({ ...m, value: 0 }))}
        revenue={{ total: 0, this_month: 0, best_month: null }}
      />,
    )
    expect(screen.getByText(/No deals won in the last 12 months yet/)).toBeInTheDocument()
    expect(screen.getByTestId('revenue-best')).toHaveTextContent('–')
  })

  it('deals won: shows the count, win rate and average deal, with a table of the months', () => {
    const d = makeDashboard()
    render(<WonChart months={d.months} won={d.deals_won} />)
    expect(screen.getByTestId('won-count')).toHaveTextContent('12')
    expect(screen.getByTestId('win-rate')).toHaveTextContent('75%')
    expect(screen.getByTestId('average-deal')).toHaveTextContent('$6,500')
    expect(
      screen.getByRole('img', { name: /^Deals won by month, last 12 months: 12 in all, a win rate of 75%/ }),
    ).toBeInTheDocument()
    expect(within(screen.getByRole('table', { name: 'Deals won by month' })).getAllByRole('row')).toHaveLength(13)
  })

  it('deals won: no win rate without closed deals', () => {
    const d = makeDashboard()
    render(<WonChart months={d.months} won={{ count: 0, lost: 0, win_rate: null, average: null }} />)
    expect(screen.getByTestId('win-rate')).toHaveTextContent('–')
    expect(screen.getByTestId('average-deal')).toHaveTextContent('–')
  })

  it('funnel: shows each stage with its share of New, with a name and a table', () => {
    render(<Funnel funnel={makeDashboard().funnel} />)
    const funnel = screen.getByTestId('funnel')
    expect(funnel).toHaveTextContent('$1,184,000')
    expect(funnel).toHaveTextContent('71%')
    expect(
      screen.getByRole('img', { name: /^Sales funnel, deals created in the last 12 months: New \$1,184,000 \(100%\)/ }),
    ).toBeInTheDocument()
    expect(within(screen.getByRole('table', { name: 'Sales funnel' })).getAllByRole('row')).toHaveLength(6)
  })

  it('funnel: empty data shows an empty state', () => {
    render(<Funnel funnel={makeDashboard().funnel.map((s) => ({ ...s, value: 0, share: 0 }))} />)
    expect(screen.getByText('No deals created in the last 12 months yet.')).toBeInTheDocument()
  })

  it('open pipeline by stage: each stage with its value and expected revenue', () => {
    render(
      <MemoryRouter>
        <StageBreakdown stages={makeDashboard().stages} />
      </MemoryRouter>,
    )
    expect(screen.getByRole('img', { name: /Proposal: 3 deals, \$92,500, expected \$46,250/ })).toBeInTheDocument()
    const table = screen.getByRole('table', { name: 'Open pipeline by stage' })
    expect(within(table).getAllByRole('row')).toHaveLength(5)
    expect(screen.getByTestId('stage-negotiation')).toHaveTextContent('$95,000')
  })
})
