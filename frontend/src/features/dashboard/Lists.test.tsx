import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '../../test/render'
import { FollowUps } from './FollowUps'
import { makeDashboard } from './fixture'
import { RecentActivity } from './RecentActivity'

describe('FollowUps', () => {
  it('shows overdue ones first, with tabs for today and the next 7 days', async () => {
    const d = makeDashboard()
    const user = userEvent.setup()
    renderWithProviders(<FollowUps items={d.follow_ups} headline={d.headline} />)
    expect(screen.getByTestId('follow-ups-todo')).toHaveTextContent('6 to do · 3 overdue · 1 today')
    expect(screen.getByRole('tab', { name: /Overdue/ })).toHaveAttribute('aria-selected', 'true')
    const panel = screen.getByRole('tabpanel')
    expect(within(panel).getByText('Send the revised quote')).toBeInTheDocument()
    // One link per follow-up: to its deal, naming the deal and its contact.
    expect(within(panel).getByRole('link', { name: 'Store rollout, phase 1 · Priya Shah' })).toHaveAttribute(
      'href',
      '/deals/9',
    )
    expect(within(panel).getByRole('checkbox', { name: 'Mark as done: Send the revised quote' })).not.toBeChecked()

    screen.getByRole('tab', { name: /Overdue/ }).focus()
    await user.keyboard('{ArrowRight}')
    expect(screen.getByRole('tab', { name: /Today/ })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: /Today/ })).toHaveFocus()
    expect(within(screen.getByRole('tabpanel')).getByText('Confirm the renewal terms')).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /Next 7 days/ }))
    expect(within(screen.getByRole('tabpanel')).getByRole('link', { name: 'Dana Okafor' })).toBeInTheDocument()
  })

  it('shows an empty state when there are none', () => {
    renderWithProviders(<FollowUps items={[]} headline={{ follow_ups: 0, overdue: 0, due_today: 0 }} />)
    expect(screen.getByText(/Nothing due in the next 7 days/)).toBeInTheDocument()
  })
})

describe('RecentActivity', () => {
  it('lists the entries with links to their records', () => {
    renderWithProviders(<RecentActivity entries={makeDashboard().recent} />)
    const list = screen.getByTestId('recent-activity')
    const items = within(list).getAllByRole('listitem')
    expect(items[0]).toHaveTextContent('Moved from Proposal to Negotiation')
    expect(within(items[0]).getByRole('link')).toHaveAttribute('href', '/deals/11')
    expect(within(items[1]).getByRole('link', { name: 'Dana Okafor' })).toHaveAttribute('href', '/contacts/6')
  })

  it('says who added each activity, and no one for a stage change', () => {
    renderWithProviders(<RecentActivity entries={makeDashboard().recent} />)
    const items = within(screen.getByTestId('recent-activity')).getAllByRole('listitem')
    expect(items[0]).not.toHaveTextContent('by ')
    expect(items[1]).toHaveTextContent('by Priya Shah')
  })

  it('shows an empty state with nothing to show', () => {
    renderWithProviders(<RecentActivity entries={[]} />)
    expect(screen.getByText(/Nothing yet/)).toBeInTheDocument()
  })
})
