/**
 * The theme: light, dark, or system, which follows the device's own setting. Light is the default.
 * The choice is kept in this browser's local storage, under the key the old mode toggle used, so a
 * choice made with it carries over.
 */

export type Theme = 'light' | 'dark' | 'system'
export type Mode = 'light' | 'dark'

/** index.html reads the same key before the page draws, so dark mode never flashes light first. */
export const THEME_STORAGE_KEY = 'accountable.mode'
export const DARK_QUERY = '(prefers-color-scheme: dark)'

/** The stored theme. Anything else, or storage that can't be read, means light. */
export function readTheme(): Theme {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY)
    return stored === 'dark' || stored === 'system' ? stored : 'light'
  } catch {
    return 'light'
  }
}

function deviceIsDark(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(DARK_QUERY).matches
}

/** The mode a theme shows now: System asks the device. */
export function modeFor(theme: Theme): Mode {
  if (theme === 'system') return deviceIsDark() ? 'dark' : 'light'
  return theme
}

/** Dark mode is an attribute on the root element, which gives the colour tokens their dark values. */
export function applyMode(mode: Mode): void {
  if (mode === 'dark') document.documentElement.setAttribute('data-mode', 'dark')
  else document.documentElement.removeAttribute('data-mode')
}

export function applyTheme(theme: Theme): void {
  applyMode(modeFor(theme))
}

export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    // Storage is blocked: the theme still applies, for this visit only
  }
}

/**
 * Follows the device's setting while System is chosen: when the device switches between light
 * and dark, the page does too, without a reload. Returns a function that stops following.
 */
export function followDevice(): () => void {
  if (typeof window.matchMedia !== 'function') return () => {}
  const query = window.matchMedia(DARK_QUERY)
  const onChange = () => {
    if (readTheme() === 'system') applyTheme('system')
  }
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}
