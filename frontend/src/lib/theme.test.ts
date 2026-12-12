import fs from 'node:fs'
import path from 'node:path'
import { applyMode, applyTheme, followDevice, modeFor, readTheme, saveTheme, THEME_STORAGE_KEY } from './theme'

const root = document.documentElement

/** A device whose light or dark setting the test can switch. */
function device(dark: boolean) {
  const listeners = new Set<() => void>()
  const query = {
    get matches() {
      return dark
    },
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => query),
  )
  return {
    switchTo(isDark: boolean) {
      dark = isDark
      listeners.forEach((listener) => listener())
    },
    listening: () => listeners.size,
  }
}

function blockStorage() {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked')
  })
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  localStorage.clear()
  root.removeAttribute('data-mode')
})

describe('readTheme', () => {
  it('is light when nothing is stored', () => {
    expect(readTheme()).toBe('light')
  })

  it.each(['light', 'dark', 'system'] as const)('reads %s', (theme) => {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
    expect(readTheme()).toBe(theme)
  })

  it('carries over a choice made with the old light and dark toggle, under the same key', () => {
    localStorage.setItem('accountable.mode', 'dark')
    expect(readTheme()).toBe('dark')
  })

  it.each(['Dark', 'night', ''])('is light when %j is stored', (value) => {
    localStorage.setItem(THEME_STORAGE_KEY, value)
    expect(readTheme()).toBe('light')
  })

  it('is light when storage cannot be read', () => {
    blockStorage()
    expect(readTheme()).toBe('light')
  })
})

describe('modeFor and applyTheme', () => {
  it('shows light and dark as they are', () => {
    expect(modeFor('light')).toBe('light')
    expect(modeFor('dark')).toBe('dark')
  })

  it("shows System as the device's setting", () => {
    device(true)
    expect(modeFor('system')).toBe('dark')
    applyTheme('system')
    expect(root).toHaveAttribute('data-mode', 'dark')
  })

  it('shows System as light on a device that says nothing', () => {
    expect(modeFor('system')).toBe('light')
  })

  it('sets dark mode on the root element, and light mode takes it away', () => {
    applyMode('dark')
    expect(root).toHaveAttribute('data-mode', 'dark')
    applyMode('light')
    expect(root).not.toHaveAttribute('data-mode')
  })
})

describe('saveTheme', () => {
  it('stores the theme under its key', () => {
    saveTheme('system')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('system')
  })

  it('fails quietly when storage is blocked', () => {
    blockStorage()
    expect(() => saveTheme('dark')).not.toThrow()
  })
})

describe('followDevice', () => {
  it('follows the device as it switches while System is chosen, and stops when told', () => {
    const phone = device(false)
    saveTheme('system')
    const stop = followDevice()
    phone.switchTo(true)
    expect(root).toHaveAttribute('data-mode', 'dark')
    phone.switchTo(false)
    expect(root).not.toHaveAttribute('data-mode')
    stop()
    expect(phone.listening()).toBe(0)
  })

  it('leaves a chosen light or dark alone when the device switches', () => {
    const phone = device(false)
    saveTheme('light')
    followDevice()
    phone.switchTo(true)
    expect(root).not.toHaveAttribute('data-mode')
  })
})

describe('index.html', () => {
  const html = fs.readFileSync(path.resolve(__dirname, '../../index.html'), 'utf8')
  const head = html.slice(0, html.indexOf('</head>'))

  it('applies the theme before the page draws, with the same key, System included', () => {
    expect(head).toContain(`localStorage.getItem('${THEME_STORAGE_KEY}')`)
    expect(head).toContain("theme === 'dark'")
    expect(head).toContain("theme === 'system'")
    expect(head).toContain("matchMedia('(prefers-color-scheme: dark)')")
    expect(head).toContain(`setAttribute('data-mode', 'dark')`)
  })

  it('draws the dark page before any stylesheet loads, in the same colour as the tokens', () => {
    const tokens = fs.readFileSync(path.resolve(__dirname, '../styles/tokens.css'), 'utf8')
    const early = html.match(/:root\[data-mode='dark'\] \{([^}]*)\}/)?.[1] ?? ''
    const darkTokens = tokens.slice(tokens.indexOf(":root[data-mode='dark']"))
    const darkPage = darkTokens.match(/--page:\s*(#[0-9a-f]{6});/i)?.[1]
    expect(darkPage).toBeDefined()
    expect(early).toContain(`background: ${darkPage};`)
    expect(early).toContain('color-scheme: dark;')
  })
})
