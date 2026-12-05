import { render, screen } from '@testing-library/react'
import { HeadlineFigures } from './HeadlineFigures'
import { makeDashboard } from './fixture'

describe('HeadlineFigures', () => {
  it('shows the open pipeline, expected revenue, open deals and how many are late', () => {
    render(<HeadlineFigures headline={makeDashboard().headline} />)
    expect(screen.getByTestId('headline-open-value')).toHaveTextContent('$266,500')
    expect(screen.getByTestId('headline-expected')).toHaveTextContent('$133,245')
    expect(screen.getByTestId('headline-open-count')).toHaveTextContent('11')
    expect(screen.getByText('running late')).toBeInTheDocument()
    expect(screen.getByTestId('headline-late')).toHaveTextContent('2')
  })

  it("doesn't mention late deals when there are none", () => {
    const { headline } = makeDashboard()
    render(<HeadlineFigures headline={{ ...headline, late_count: 0 }} />)
    expect(screen.queryByText('running late')).not.toBeInTheDocument()
  })
})
