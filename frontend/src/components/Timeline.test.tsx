import { screen, within } from '@testing-library/react'
import { renderWithProviders } from '../test/render'
import { activityEntry, stageChangeEntry, TOM } from '../test/records'
import { Timeline } from './Timeline'

describe('Timeline', () => {
  it('says who added each activity, and no one for a stage change', () => {
    renderWithProviders(
      <Timeline
        current={{ kind: 'deal', id: 11 }}
        entries={[activityEntry({ id: 1, created_by: TOM }), stageChangeEntry({ id: 2 })]}
      />,
    )
    const [activity, change] = screen.getAllByRole('listitem')
    expect(within(activity).getByText(/by Tom Ellis/)).toBeInTheDocument()
    expect(change).not.toHaveTextContent('by ')
  })
})
