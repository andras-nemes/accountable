import { useState } from 'react'
import type { SortState } from '../components/DataTable'

/** Search, sort and page for a table. A new search or sort goes back to page 1. */
export function useTableState(defaultSort: SortState) {
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<SortState>(defaultSort)
  const [page, setPage] = useState(1)
  return {
    q,
    sort,
    page,
    params: { q, sort: sort.id, order: sort.order, page, page_size: 25 },
    onSearch: (value: string) => {
      setQ(value)
      setPage(1)
    },
    onSort: (value: SortState) => {
      setSort(value)
      setPage(1)
    },
    onPage: setPage,
  }
}

/** Which dialog is open on a page. */
export type DialogState<T> = { mode: 'add' } | { mode: 'edit'; record: T } | null
