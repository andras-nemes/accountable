// @vitest-environment node
// Reads tokens.css and checks WCAG 2.1 contrast in both modes, so no page is needed.
import fs from 'node:fs'
import path from 'node:path'

type Rgba = [number, number, number, number]
type Mode = 'light' | 'dark'

const css = fs.readFileSync(path.resolve(__dirname, 'tokens.css'), 'utf8')

function block(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`)
  const body = css.slice(start, css.indexOf('\n}', start))
  return Object.fromEntries([...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]))
}

const LIGHT = block(':root')
const DARK = block(":root[data-mode='dark']")

function token(name: string, mode: Mode): string {
  const value = (mode === 'dark' && DARK[name]) || LIGHT[name]
  if (value === undefined) throw new Error(`No token ${name}`)
  const ref = value.match(/^var\((--[\w-]+)\)$/)
  return ref ? token(ref[1], mode) : value
}

function parse(colour: string): Rgba {
  const hex = colour.match(/^#([0-9a-f]{6})$/i)
  if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)).concat(1) as Rgba
  const rgba = colour.match(/^rgba?\(([^)]+)\)$/)
  if (rgba) {
    const [r, g, b, a = 1] = rgba[1].split(',').map(Number)
    return [r, g, b, a]
  }
  throw new Error(`Not a colour: ${colour}`)
}

/** A colour as it shows: see-through tokens laid over the surfaces under them, last first. */
function shown(mode: Mode, ...layers: string[]): Rgba {
  return layers
    .map((name) => parse(token(name, mode)))
    .reduceRight((under, over) => {
      const a = over[3]
      return [0, 1, 2].map((i) => over[i] * a + under[i] * (1 - a)).concat(1) as Rgba
    })
}

function luminance([r, g, b]: Rgba): number {
  const [lr, lg, lb] = [r, g, b].map((v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb
}

function contrast(a: Rgba, b: Rgba): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** [text, surface and the surfaces under it] */
const TEXT_PAIRS: [string, string[]][] = [
  ...[
    '--page',
    '--panel',
    '--table-head',
    '--row-hover',
    '--menu-bg',
    '--segment-on',
    '--field-focus',
    '--button-hover',
  ].map((s): [string, string[]] => ['--ink', [s]]),
  ...['--page', '--panel', '--table-head', '--late-card'].map((s): [string, string[]] => ['--muted', [s]]),
  ['--ink', ['--late-card']],
  ['--ink', ['--column-bg', '--page']],
  ['--muted', ['--column-bg', '--page']],
  ['--muted', ['--card-closed', '--column-closed-bg', '--page']],
  ...['green', 'marigold', 'coral', 'cerulean', 'raspberry'].flatMap((c): [string, string[]][] => [
    [`--${c}-t`, ['--page']],
    [`--${c}-t`, ['--panel']],
    [`--${c}-t`, [`--${c}-tint`]],
  ]),
  ['--raspberry-t', ['--late-card']],
  ['--primary-ink', ['--primary-bg']],
  ['--primary-ink', ['--primary-hover']],
  ['--action-ink', ['--green']],
  ['--action-ink', ['--action-hover']],
  ['--on-strong', ['--danger-bg']],
  ['--on-strong', ['--danger-hover']],
  ['--toast-ink', ['--toast-bg']],
  ...['--hero-ink', '--hero-strong', '--green-light', '--raspberry-light'].map((t): [string, string[]] => [
    t,
    ['--hero'],
  ]),
  ['--hero-ink', ['--hero-tile', '--hero']],
  ...['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'].flatMap((s): [string, string[]][] => [
    [`--stage-${s}-text`, ['--panel']],
    [`--stage-${s}-text`, ['--page']],
    [`--stage-${s}-text`, [`--stage-${s}-tint`]],
    [`--stage-${s}-on-bar`, [`--stage-${s}-bar`]],
  ]),
  ['--chart-tick', ['--panel']],
  ['--chart-label', ['--panel']],
  ['--callout-ink', ['--callout-bg']],
  ['--tooltip-ink', ['--tooltip-bg']],
  ['--tooltip-label', ['--tooltip-bg']],
]

describe.each<Mode>(['light', 'dark'])('tokens in %s mode', (mode) => {
  it.each(TEXT_PAIRS)('%s on %s meets 4.5:1', (text, surfaces) => {
    expect(contrast(shown(mode, text), shown(mode, ...surfaces))).toBeGreaterThanOrEqual(4.5)
  })

  it.each(['--page', '--panel'])('the Cerulean focus ring meets 3:1 on %s', (surface) => {
    expect(contrast(shown(mode, '--cerulean'), shown(mode, surface))).toBeGreaterThanOrEqual(3)
  })
})

describe('dark mode', () => {
  it('only gives new values to tokens light mode has, so no colour is dark-only', () => {
    expect(Object.keys(DARK).filter((name) => !(name in LIGHT))).toEqual([])
  })

  it('keeps Won and Lost apart, and both visible on black panels', () => {
    const [won, lost, panel] = ['--stage-won', '--stage-lost', '--panel'].map((t) => shown('dark', t))
    expect(contrast(won, lost)).toBeGreaterThanOrEqual(3)
    expect(contrast(won, panel)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(lost, panel)).toBeGreaterThanOrEqual(4.5)
  })

  it('uses the brand skill dark surfaces', () => {
    expect(token('--page', 'dark')).toBe('#04232e')
    expect(token('--panel', 'dark')).toBe('#000000')
  })
})
