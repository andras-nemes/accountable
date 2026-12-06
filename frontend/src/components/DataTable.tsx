import { tableFeatures, useTable, createColumnHelper } from '@tanstack/react-table'
import { useEffect, useEffectEvent, useMemo, useState, type ReactNode } from 'react'
import { formatNumber } from '../lib/format'
import { Icon } from './Icon'
import { EmptyState, ErrorState, SkeletonRows } from './States'

export interface TableColumn<T> {
  id: string
  header: string
  cell: (row: T) => ReactNode
  sortable?: boolean
  numeric?: boolean
}

export interface SortState {
  id: string
  order: 'asc' | 'desc'
}

export const SEARCH_DELAY_MS = 250

const features = tableFeatures({})

/**
 * A table with search, sort and paging done by the backend, and Edit and Delete on each row.
 * A click on a row, or Enter on a focused row, opens the record.
 */
export function DataTable<T extends { id: number }>({
  label,
  columns,
  rows,
  total,
  page,
  pageSize,
  onPage,
  sort,
  onSort,
  search,
  onSearch,
  searchLabel,
  loading,
  error,
  onRetry,
  onOpen,
  onEdit,
  onDelete,
  rowName,
  empty,
  toolbar,
}: {
  label: string
  columns: TableColumn<T>[]
  rows: T[]
  total: number
  page: number
  pageSize: number
  onPage: (page: number) => void
  sort: SortState
  onSort: (sort: SortState) => void
  search: string
  onSearch: (q: string) => void
  searchLabel: string
  loading?: boolean
  error?: unknown
  onRetry?: () => void
  onOpen: (row: T) => void
  onEdit: (row: T) => void
  onDelete: (row: T) => void
  rowName: (row: T) => string
  empty: ReactNode
  toolbar?: ReactNode
}) {
  // Search after a short pause in typing.
  const [text, setText] = useState(search)
  const searchNow = useEffectEvent((q: string) => onSearch(q))
  useEffect(() => {
    if (text === search) return
    const timer = setTimeout(() => searchNow(text), SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [text, search])

  const tableColumns = useMemo(() => {
    const helper = createColumnHelper<typeof features, T>()
    return helper.columns(
      columns.map((column) =>
        helper.display({ id: column.id, header: column.header, cell: ({ row }) => column.cell(row.original) }),
      ),
    )
  }, [columns])
  const table = useTable({ features, columns: tableColumns, data: rows })
  const byId = useMemo(() => new Map(columns.map((c) => [c.id, c])), [columns])

  const pages = Math.max(1, Math.ceil(total / pageSize))
  // Deleting the last row on the last page leaves that page empty: go back to the last page there is.
  useEffect(() => {
    if (!loading && !error && page > pages) onPage(pages)
  }, [loading, error, page, pages, onPage])
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1
  const last = Math.min(total, page * pageSize)

  const sortBy = (id: string) => {
    onSort(sort.id === id ? { id, order: sort.order === 'asc' ? 'desc' : 'asc' } : { id, order: 'asc' })
  }

  return (
    <section className="panel table-panel" aria-label={label}>
      <div className="table-toolbar">
        <div className="search-box">
          <Icon name="search" small />
          <input
            type="search"
            aria-label={searchLabel}
            placeholder={searchLabel}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        </div>
        {toolbar}
        <span
          className="muted"
          style={{ marginLeft: 'auto', fontSize: 13 }}
          aria-live="polite"
          data-testid="result-count"
        >
          {loading && rows.length === 0 ? 'Loading…' : `${formatNumber(total)} ${total === 1 ? 'result' : 'results'}`}
        </span>
      </div>
      {error ? (
        <div style={{ padding: 16 }}>
          <ErrorState error={error} onRetry={onRetry} />
        </div>
      ) : (
        <table className="data" aria-label={label} aria-busy={loading || undefined}>
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const column = byId.get(header.column.id)!
                  const active = sort.id === column.id
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      className={column.numeric ? 'numeric' : undefined}
                      aria-sort={active ? (sort.order === 'asc' ? 'ascending' : 'descending') : undefined}
                    >
                      {column.sortable ? (
                        <button type="button" onClick={() => sortBy(column.id)}>
                          {column.header}
                          <Icon name={active ? (sort.order === 'asc' ? 'arrowUp' : 'arrowDown') : 'sort'} small />
                          {active && (
                            <span className="sr-only">
                              {sort.order === 'asc' ? ', sorted ascending' : ', sorted descending'}
                            </span>
                          )}
                        </button>
                      ) : (
                        column.header
                      )}
                    </th>
                  )
                })}
                <th scope="col" className="actions">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            ))}
          </thead>
          <tbody>
            {loading && rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length + 1}>
                  <SkeletonRows rows={6} label={`Loading ${label.toLowerCase()}`} />
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length + 1}>
                  <EmptyState>{search ? `Nothing matches “${search}”. Try another search.` : empty}</EmptyState>
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr
                  key={row.original.id}
                  tabIndex={0}
                  aria-label={rowName(row.original)}
                  onClick={() => onOpen(row.original)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && event.target === event.currentTarget) onOpen(row.original)
                  }}
                >
                  {row.getAllCells().map((cell) => (
                    <td key={cell.id} className={byId.get(cell.column.id)?.numeric ? 'numeric' : undefined}>
                      <table.FlexRender cell={cell} />
                    </td>
                  ))}
                  <td className="actions">
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Edit ${rowName(row.original)}`}
                      onClick={(event) => {
                        event.stopPropagation()
                        onEdit(row.original)
                      }}
                    >
                      <Icon name="edit" small />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Delete ${rowName(row.original)}`}
                      onClick={(event) => {
                        event.stopPropagation()
                        onDelete(row.original)
                      }}
                    >
                      <Icon name="trash" small />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      )}
      <div className="table-footer">
        <span>
          {total > 0 ? `Showing ${formatNumber(first)}–${formatNumber(last)} of ${formatNumber(total)}` : 'No results'}
        </span>
        <div className="pager">
          <span>
            Page {formatNumber(page)} of {formatNumber(pages)}
          </span>
          <button type="button" className="btn small on-page" onClick={() => onPage(page - 1)} disabled={page <= 1}>
            <Icon name="chevronLeft" small />
            Previous
          </button>
          <button type="button" className="btn small on-page" onClick={() => onPage(page + 1)} disabled={page >= pages}>
            Next
            <Icon name="chevronRight" small />
          </button>
        </div>
      </div>
    </section>
  )
}
