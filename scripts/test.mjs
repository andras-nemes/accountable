// `npm test`: runs every test suite (backend unit, frontend unit, end to end), even when an
// earlier one fails, then prints a summary. Exits with 1 if any suite failed.
import { spawnSync } from 'node:child_process'

const suites = [
  ['Backend unit and API tests (pytest)', 'npm run test:backend'],
  ['Frontend unit tests (Vitest)', 'npm run test:frontend'],
  ['End-to-end tests (Playwright, Chrome)', 'npm run test:e2e'],
]

const results = []
for (const [name, command] of suites) {
  console.log(`\n=== ${name} ===\n`)
  const started = Date.now()
  const run = spawnSync(command, { stdio: 'inherit', shell: true })
  results.push({ name, ok: run.status === 0, seconds: Math.round((Date.now() - started) / 1000) })
}

console.log('\n=== Summary ===')
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name} (${r.seconds}s)`)
const failed = results.filter((r) => !r.ok).length
console.log(failed ? `\n${failed} of ${results.length} suites failed.` : '\nAll test suites passed.')
process.exit(failed ? 1 : 0)
