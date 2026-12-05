import * as AlertDialog from '@radix-ui/react-alert-dialog'
import { useState } from 'react'
import { errorMessage } from '../api/client'
import { useDeleteImpact, useDeleteRecord } from '../api/queries'
import type { DeleteKind } from '../api/types'
import { deleteConsequence, KIND_WORD } from './deleteWording'
import { Skeleton } from './States'
import { useReturnFocus } from './useReturnFocus'

/** Asks before deleting, and says what happens to the records linked to this one. */
export function ConfirmDelete({
  kind,
  id,
  name,
  open,
  onOpenChange,
  onDeleted,
}: {
  kind: DeleteKind
  id: number
  name: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted?: () => void
}) {
  const impact = useDeleteImpact(kind, id, open)
  const remove = useDeleteRecord(kind)
  const [error, setError] = useState<string | null>(null)
  const onCloseAutoFocus = useReturnFocus(open)
  const waiting = kind !== 'activities' && impact.isPending

  const confirm = async (event: React.MouseEvent) => {
    event.preventDefault()
    setError(null)
    try {
      await remove.mutateAsync(id)
      onOpenChange(false)
      onDeleted?.()
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) setError(null)
        onOpenChange(next)
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="dialog-overlay" />
        <AlertDialog.Content className="dialog narrow" onCloseAutoFocus={onCloseAutoFocus}>
          <AlertDialog.Title className="dialog-title">
            Delete {kind === 'activities' ? 'this activity' : name}?
          </AlertDialog.Title>
          <AlertDialog.Description className="dialog-description" asChild>
            <div>
              {waiting ? (
                <Skeleton width="80%" />
              ) : impact.isError ? (
                errorMessage(impact.error)
              ) : (
                <p data-testid="delete-consequence">{deleteConsequence(kind, impact.data)}</p>
              )}
              <p style={{ marginTop: 6 }}>This can't be undone.</p>
            </div>
          </AlertDialog.Description>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="form-actions">
            <AlertDialog.Cancel className="btn on-page">Cancel</AlertDialog.Cancel>
            <AlertDialog.Action className="btn danger" onClick={confirm} disabled={waiting || remove.isPending}>
              Delete {KIND_WORD[kind]}
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
