import fs from 'node:fs'
import path from 'node:path'
import { applyMode, MODE_STORAGE_KEY, readMode, saveMode } from './mode'

const root = document.documentElement

afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
  root.removeAttribute('data-mode')
})

function blockStorage() {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('blocked')
  })
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new Error('blocked')
  })
}

describe('readMode', () => {
  it('is light when nothing is stored', () => {
    expect(readMode()).toBe('light')
  })

  it('is dark when dark is stored', () => {
    localStorage.setItem(MODE_STORAGE_KEY, 'dark')
    expect(readMode()).toBe('dark')
  })

  it.each(['light', 'Dark', 'night', ''])('is light when %j is stored', (value) => {
    localStorage.setItem(MODE_STORAGE_KEY, value)
    expect(readMode()).toBe('light')
  })

  it('is light when storage cannot be read', () => {
    blockStorage()
    expect(readMode()).toBe('light')
  })
})

describe('applyMode', () => {
  it('sets dark mode on the root element, and light mode takes it away', () => {
    applyMode('dark')
    expect(root).toHaveAttribute('data-mode', 'dark')
    applyMode('light')
    expect(root).not.toHaveAttribute('data-mode')
  })
})

describe('saveMode', () => {
  it('stores the mode under its key', () => {
    saveMode('dark')
    expect(localStorage.getItem(MODE_STORAGE_KEY)).toBe('dark')
    saveMode('light')
    expect(localStorage.getItem(MODE_STORAGE_KEY)).toBe('light')
  })

  it('fails quietly when storage is blocked', () => {
    blockStorage()
    expect(() => saveMode('dark')).not.toThrow()
  })
})

describe('index.html', () => {
  it('applies dark mode before the page draws, with the same key and attribute', () => {
    const html = fs.readFileSync(path.resolve(__dirname, '../../index.html'), 'utf8')
    const head = html.slice(0, html.indexOf('</head>'))
    expect(head).toContain(`localStorage.getItem('${MODE_STORAGE_KEY}') === 'dark'`)
    expect(head).toContain(`setAttribute('data-mode', 'dark')`)
  })

  it('draws the dark page before any stylesheet loads, in the same colour as the tokens', () => {
    const html = fs.readFileSync(path.resolve(__dirname, '../../index.html'), 'utf8')
    const tokens = fs.readFileSync(path.resolve(__dirname, '../styles/tokens.css'), 'utf8')
    const early = html.match(/:root\[data-mode='dark'\] \{([^}]*)\}/)?.[1] ?? ''
    const darkTokens = tokens.slice(tokens.indexOf(":root[data-mode='dark']"))
    const darkPage = darkTokens.match(/--page:\s*(#[0-9a-f]{6});/i)?.[1]
    expect(darkPage).toBeDefined()
    expect(early).toContain(`background: ${darkPage};`)
    expect(early).toContain('color-scheme: dark;')
  })
})
