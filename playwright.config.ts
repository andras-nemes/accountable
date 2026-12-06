import { defineConfig } from '@playwright/test'
import os from 'node:os'

/**
 * The end-to-end tests. Spec files run in parallel, and each worker starts its own backend,
 * frontend and database (see `e2e/fixtures.ts`), so nothing needs to be running and the
 * user's own data is never touched. Tests inside one file run in order.
 *
 * The speed tests run last and alone, so other tests don't slow the times they measure.
 * `E2E_WORKERS` sets the number of workers, for a slower or faster machine.
 */
const workers = Number(process.env.E2E_WORKERS ?? Math.max(1, Math.min(6, Math.floor(os.cpus().length / 2) + 1)))

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/globalSetup.ts',
  fullyParallel: false,
  workers,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  // In CI, also an HTML report in playwright-report/, which the workflow uploads when the run fails
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'app', testIgnore: /performance\.spec\.ts/ },
    { name: 'speed', testMatch: /performance\.spec\.ts/, dependencies: ['app'] },
  ],
})
