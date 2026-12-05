import { useRef } from 'react'

/**
 * Remembers what had the focus when a dialog opened, and gives it back when it closes.
 * Radix only does this for its own Trigger; our dialogs are opened from many places.
 */
export function useReturnFocus(open: boolean) {
  const returnTo = useRef<HTMLElement | null>(null)
  const wasOpen = useRef(false)
  if (open && !wasOpen.current && typeof document !== 'undefined') {
    returnTo.current = document.activeElement as HTMLElement | null
  }
  wasOpen.current = open
  return (event: Event) => {
    event.preventDefault()
    const target = returnTo.current
    if (target && target.isConnected && target !== document.body) target.focus()
    else document.getElementById('main')?.focus()
  }
}
