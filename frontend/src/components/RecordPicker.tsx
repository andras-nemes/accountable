import { forwardRef, type SelectHTMLAttributes } from 'react'
import { useOptions } from '../api/queries'
import type { Ref } from '../api/types'

/** A list to pick an organization, contact or deal from. `current` is shown straight away,
 * before the list has loaded, so a form's existing choice is never lost. */
export const RecordPicker = forwardRef<
  HTMLSelectElement,
  SelectHTMLAttributes<HTMLSelectElement> & {
    kind: 'organizations' | 'contacts' | 'deals'
    current?: Ref | null
    emptyLabel?: string
  }
>(function RecordPicker({ kind, current, emptyLabel = 'None', ...props }, ref) {
  const options = useOptions(kind)
  // The current choice keeps the same option element when the list loads, so it stays selected.
  const list = (options.data ?? []).filter((o) => o.id !== current?.id)
  return (
    <select ref={ref} {...props}>
      <option value="">{options.isPending && !current ? 'Loading…' : emptyLabel}</option>
      {current && <option value={String(current.id)}>{current.name}</option>}
      {list.map((option) => (
        <option key={option.id} value={String(option.id)}>
          {option.name}
        </option>
      ))}
    </select>
  )
})
