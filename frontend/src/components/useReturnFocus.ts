import { useLayoutEffect, useRef } from 'react'

/**
 * Remembers what had the focus when a dialog opened, and gives it back when it closes.
 * Radix only does this for its own Trigger; our dialogs are opened from many places.
 */
export function useReturnFocus(open: boolean) {
  const returnTo = useRef<HTMLElement | null>(null)
  // A layout effect runs before the dialog's own effects move the focus into it
  useLayoutEffect(() => {
    if (open) returnTo.current = document.activeElement as HTMLElement | null
  }, [open])
  return (event: Event) => {
    event.preventDefault()
    const target = returnTo.current
    if (target && target.isConnected && target !== document.body) target.focus()
    else document.getElementById('main')?.focus()
  }
}
