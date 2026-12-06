// @vitest-environment node
// Reads the source files, so no page is needed.
import fs from 'node:fs'
import path from 'node:path'

const SRC = path.resolve(__dirname, '..')
const COLOUR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(/i

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) return sourceFiles(full)
    return /\.(css|tsx?)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [full] : []
  })
}

describe('colours', () => {
  // Tests may name the colours they expect, so they are left out
  it('live only in tokens.css, so light and dark mode each set them in one place', () => {
    const tokens = path.join(SRC, 'styles', 'tokens.css')
    const strays = sourceFiles(SRC)
      .filter((file) => file !== tokens)
      .flatMap((file) =>
        fs
          .readFileSync(file, 'utf8')
          .split('\n')
          .flatMap((line, i) => (COLOUR.test(line) ? [`${path.relative(SRC, file)}:${i + 1}: ${line.trim()}`] : [])),
      )
    expect(strays).toEqual([])
  })
})
