// Runs a list of named commands one after another, every one even when an earlier one fails,
// then prints a PASS/FAIL summary and exits with 1 if any failed. Used by `npm test` and
// `npm run check`.
import { spawnSync } from 'node:child_process'

/** The test suites `npm test` runs. Unit test coverage under 80% fails its suite. */
export const testSuites = [
  ['Backend unit and API tests, with coverage (pytest)', 'npm run test:backend'],
  ['Frontend unit tests, with coverage (Vitest)', 'npm run test:frontend'],
  ['End-to-end tests (Playwright, Chrome)', 'npm run test:e2e'],
]

export function runSteps(steps, { done = 'All steps passed.' } = {}) {
  const results = []
  for (const [name, command] of steps) {
    console.log(`\n=== ${name} ===\n`)
    const started = Date.now()
    const run = spawnSync(command, { stdio: 'inherit', shell: true })
    results.push({ name, ok: run.status === 0, seconds: Math.round((Date.now() - started) / 1000) })
  }

  console.log('\n=== Summary ===')
  for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name} (${r.seconds}s)`)
  const failed = results.filter((r) => !r.ok).length
  console.log(failed ? `\n${failed} of ${results.length} failed.` : `\n${done}`)
  process.exit(failed ? 1 : 0)
}
