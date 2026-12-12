/** Who added a record and who last changed it, under the record page's details. */
import type { PersonRef } from '../api/types'
import { formatDate } from '../lib/format'
import { localToday } from '../lib/today'

interface Recorded {
  created_at: string
  updated_at: string
  created_by: PersonRef
  updated_by: PersonRef
}

/** The local date of a stored UTC time, as the browser's calendar has it. */
function localDate(iso: string): string {
  return formatDate(localToday(new Date(iso)))
}

export function AddedBy({ record }: { record: Recorded }) {
  const changed = record.updated_at !== record.created_at || record.updated_by.id !== record.created_by.id
  return (
    <p className="record-meta">
      Added by {record.created_by.name} on {localDate(record.created_at)}
      {changed && (
        <>
          <span aria-hidden="true"> · </span>
          <span>
            Last changed by {record.updated_by.name} on {localDate(record.updated_at)}
          </span>
        </>
      )}
    </p>
  )
}
