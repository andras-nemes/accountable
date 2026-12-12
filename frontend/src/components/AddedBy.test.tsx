import { render, screen } from '@testing-library/react'
import { AddedBy } from './AddedBy'

const PRIYA = { id: 'local-priya', name: 'Priya Shah' }
const TOM = { id: 'local-tom', name: 'Tom Ellis' }

describe('who added a record and who last changed it', () => {
  it('says who added it and when, in the browser format', () => {
    const at = '2026-12-03T10:00:00Z'
    render(<AddedBy record={{ created_at: at, updated_at: at, created_by: PRIYA, updated_by: PRIYA }} />)
    expect(screen.getByText(/Added by Priya Shah on/)).toHaveTextContent(/3 Dec 2026|Dec 3, 2026/)
    expect(screen.queryByText(/Last changed/)).not.toBeInTheDocument()
  })

  it('adds who last changed it once it has been changed', () => {
    render(
      <AddedBy
        record={{
          created_at: '2026-12-03T10:00:00Z',
          updated_at: '2026-12-10T15:00:00Z',
          created_by: PRIYA,
          updated_by: TOM,
        }}
      />,
    )
    expect(screen.getByText(/Last changed by Tom Ellis on/)).toHaveTextContent(/10 Dec 2026|Dec 10, 2026/)
  })
})
