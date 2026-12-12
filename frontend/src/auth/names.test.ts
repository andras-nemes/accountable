// @vitest-environment node
import { initials } from './names'

describe('initials', () => {
  it.each([
    ['Priya Shah', 'PS'],
    ['priya.shah', 'PS'],
    ['priya', 'P'],
    ['ana-maria_costa', 'AC'],
    ['  Tom   van der Berg  ', 'TB'],
    ['émile durand', 'ÉD'],
    ['', '?'],
  ])('%s gives %s', (name, expected) => {
    expect(initials(name)).toBe(expected)
  })
})
