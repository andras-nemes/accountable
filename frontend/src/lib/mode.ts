/** Light and dark mode. Light is the default; the choice is kept in this browser's local storage. */

export type Mode = 'light' | 'dark'

/** index.html reads the same key before the page draws, so dark mode never flashes light first. */
export const MODE_STORAGE_KEY = 'accountable.mode'

/** The stored mode. Anything but "dark", or storage that can't be read, means light. */
export function readMode(): Mode {
  try {
    return localStorage.getItem(MODE_STORAGE_KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

/** Dark mode is an attribute on the root element, which gives the colour tokens their dark values. */
export function applyMode(mode: Mode): void {
  if (mode === 'dark') document.documentElement.setAttribute('data-mode', 'dark')
  else document.documentElement.removeAttribute('data-mode')
}

export function saveMode(mode: Mode): void {
  try {
    localStorage.setItem(MODE_STORAGE_KEY, mode)
  } catch {
    // Storage is blocked: the mode still applies, for this visit only
  }
}
