import * as Dialog from '@radix-ui/react-dialog'
import type { ReactNode } from 'react'
import { Icon } from './Icon'
import { useReturnFocus } from './useReturnFocus'

/** A dialog over the page for adding and editing. Holds the focus, closes with Escape and
 * gives the focus back to where it was. */
export function RecordDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  narrow,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: ReactNode
  narrow?: boolean
}) {
  const onCloseAutoFocus = useReturnFocus(open)
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content
          className={`dialog${narrow ? ' narrow' : ''}`}
          onCloseAutoFocus={onCloseAutoFocus}
          {...(description ? {} : { 'aria-describedby': undefined })}
        >
          <Dialog.Title className="dialog-title">{title}</Dialog.Title>
          {description && <Dialog.Description className="dialog-description">{description}</Dialog.Description>}
          <div className="dialog-body">{children}</div>
          <Dialog.Close className="icon-btn dialog-close" aria-label="Close">
            <Icon name="close" small />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
