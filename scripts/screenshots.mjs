// `npm run screenshots`: takes the screenshots for the product owner again, into docs/walkthrough/
// and docs/changes/dark-mode/. Run it when a change alters how a screen looks, then commit them.
// `npm test` takes them too, but into test-results/, so it never leaves changed PNGs in git.
import { spawnSync } from 'node:child_process'

const specs = 'e2e/walkthrough.spec.ts e2e/theme.spec.ts'
const result = spawnSync(`npx playwright test ${specs}`, {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, ACCOUNTABLE_SCREENSHOTS: '1' },
})
process.exit(result.status ?? 1)
