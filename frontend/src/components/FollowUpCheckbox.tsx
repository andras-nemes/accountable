import { useId, useState } from 'react'
import { errorMessage } from '../api/client'
import { useMarkDone } from '../api/queries'
import { useToast } from './Toasts'

/** Marks a follow-up done (or not done again). It shows the change at once and puts it back if
 * the save fails. */
export function FollowUpCheckbox({
  id,
  done,
  description,
  compact = false,
}: {
  id: number
  done: boolean
  description: string
  /** Just the box, beside the follow-up's description, as on the dashboard. */
  compact?: boolean
}) {
  const markDone = useMarkDone()
  const toast = useToast()
  const inputId = useId()
  const [shown, setShown] = useState(done)
  // When the saved value changes, show it
  const [savedDone, setSavedDone] = useState(done)
  if (done !== savedDone) {
    setSavedDone(done)
    setShown(done)
  }
  return (
    <label
      htmlFor={inputId}
      className={`follow-up-check${compact ? ' compact' : ''}`}
      title={compact ? 'Mark as done' : undefined}
    >
      <input
        id={inputId}
        type="checkbox"
        aria-label={`${shown ? 'Done' : 'Mark as done'}: ${description}`}
        checked={shown}
        disabled={markDone.isPending}
        onChange={(event) => {
          const next = event.target.checked
          setShown(next)
          markDone.mutate(
            { id, done: next },
            {
              onError: (error) => {
                setShown(!next)
                toast(errorMessage(error), 'error')
              },
            },
          )
        }}
      />
      {!compact && <span>{shown ? 'Done' : 'Mark as done'}</span>}
    </label>
  )
}
