import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { DataTable, SEARCH_DELAY_MS, type SortState, type TableColumn } from './DataTable'

interface Row {
  id: number
  name: string
  value: number
}

const columns: TableColumn<Row>[] = [
  { id: 'name', header: 'Name', cell: (r) => r.name, sortable: true },
  { id: 'value', header: 'Value', cell: (r) => r.value, sortable: true, numeric: true },
]

function Harness({
  onSearch = () => {},
  onPage = () => {},
  onOpen = () => {},
  total = 60,
  page = 1,
}: {
  onSearch?: (q: string) => void
  onPage?: (p: number) => void
  onOpen?: (r: Row) => void
  total?: number
  page?: number
}) {
  const [sort, setSort] = useState<SortState>({ id: 'name', order: 'asc' })
  const [search, setSearch] = useState('')
  const rows = [
    { id: 1, name: 'Kestrel Logistics', value: 5 },
    { id: 2, name: 'Marlow Studio', value: 9 },
  ]
  return (
    <DataTable<Row>
      label="Organizations"
      columns={columns}
      rows={rows}
      total={total}
      page={page}
      pageSize={25}
      onPage={onPage}
      sort={sort}
      onSort={setSort}
      search={search}
      onSearch={(q) => {
        setSearch(q)
        onSearch(q)
      }}
      searchLabel="Search organizations"
      onOpen={onOpen}
      onEdit={() => {}}
      onDelete={() => {}}
      rowName={(r) => r.name}
      empty="No organizations yet."
    />
  )
}

describe('DataTable', () => {
  it('searches after a pause in typing, not on every key', async () => {
    const onSearch = vi.fn()
    const user = userEvent.setup()
    render(<Harness onSearch={onSearch} />)
    await user.type(screen.getByRole('searchbox', { name: 'Search organizations' }), 'kes')
    expect(onSearch).not.toHaveBeenCalled()
    await act(() => new Promise((resolve) => setTimeout(resolve, SEARCH_DELAY_MS + 100)))
    expect(onSearch).toHaveBeenCalledTimes(1)
    expect(onSearch).toHaveBeenCalledWith('kes')
  })

  it('sorts when a heading is clicked and shows the direction', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const name = screen.getByRole('columnheader', { name: /Name/ })
    const value = screen.getByRole('columnheader', { name: /Value/ })
    expect(name).toHaveAttribute('aria-sort', 'ascending')
    expect(value).not.toHaveAttribute('aria-sort')

    await user.click(within(name).getByRole('button'))
    expect(name).toHaveAttribute('aria-sort', 'descending')

    await user.click(within(value).getByRole('button'))
    expect(value).toHaveAttribute('aria-sort', 'ascending')
    expect(name).not.toHaveAttribute('aria-sort')
  })

  it('shows the number of results and pages through them', async () => {
    const onPage = vi.fn()
    const user = userEvent.setup()
    const { rerender } = render(<Harness onPage={onPage} total={60} page={1} />)
    expect(screen.getByTestId('result-count')).toHaveTextContent('60 results')
    expect(screen.getByText('Showing 1–25 of 60')).toBeInTheDocument()
    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Next' }))
    expect(onPage).toHaveBeenCalledWith(2)

    rerender(<Harness onPage={onPage} total={60} page={3} />)
    expect(screen.getByText('Showing 51–60 of 60')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  })

  it('opens a row with a click or Enter', async () => {
    const onOpen = vi.fn()
    const user = userEvent.setup()
    render(<Harness onOpen={onOpen} />)
    await user.click(screen.getByText('Kestrel Logistics'))
    expect(onOpen).toHaveBeenLastCalledWith(expect.objectContaining({ id: 1 }))
    screen.getByRole('row', { name: 'Marlow Studio' }).focus()
    await user.keyboard('{Enter}')
    expect(onOpen).toHaveBeenLastCalledWith(expect.objectContaining({ id: 2 }))
  })

  it('has Edit and Delete on each row that do not open it', async () => {
    const onOpen = vi.fn()
    const user = userEvent.setup()
    render(<Harness onOpen={onOpen} />)
    await user.click(screen.getByRole('button', { name: 'Edit Kestrel Logistics' }))
    expect(screen.getByRole('button', { name: 'Delete Marlow Studio' })).toBeInTheDocument()
    expect(onOpen).not.toHaveBeenCalled()
  })
})

describe('after the last row on the last page is deleted', () => {
  it('goes back to the last page there is', () => {
    const onPage = vi.fn()
    // On page 3 of what is now 50 results: page 3 no longer exists.
    render(<Harness page={3} total={50} onPage={onPage} />)
    expect(onPage).toHaveBeenCalledWith(2)
  })

  it('stays put while the page exists', () => {
    const onPage = vi.fn()
    render(<Harness page={2} total={50} onPage={onPage} />)
    expect(onPage).not.toHaveBeenCalled()
  })
})
