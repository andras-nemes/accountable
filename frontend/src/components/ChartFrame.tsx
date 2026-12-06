import type { ReactNode } from 'react'

/**
 * A chart with a text alternative: an accessible name that sums it up, and its figures as a
 * table for screen readers. The drawing itself is hidden from them.
 */
export function ChartFrame({
  summary,
  caption,
  columns,
  rows,
  children,
}: {
  summary: string
  caption: string
  columns: string[]
  rows: (string | number)[][]
  children: ReactNode
}) {
  return (
    <figure className="chart-frame">
      <div role="img" aria-label={summary}>
        <div aria-hidden="true">{children}</div>
      </div>
      {/* A table ignores a 1px size, so the hiding is done by a wrapper. */}
      <div className="sr-only">
        <table>
          <caption>{caption}</caption>
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i}>
                {row.map((cell, j) =>
                  j === 0 ? (
                    <th key={j} scope="row">
                      {cell}
                    </th>
                  ) : (
                    <td key={j}>{cell}</td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  )
}
