import { test as base, expect, type Browser, type Page } from '@playwright/test'
import { execFileSync, spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { existsSync } from 'node:fs'
import net from 'node:net'
import path from 'node:path'

/**
 * Each Playwright worker runs its own backend, frontend and database, so spec files can run in
 * parallel without touching each other's data. TEST_PARALLEL_INDEX is the worker's slot
 * (0, 1, 2…), set by Playwright in every worker process.
 */
const slot = Number(process.env.TEST_PARALLEL_INDEX ?? 0)
export const E2E_DB = path.resolve(`data/e2e/worker-${slot}.db`)

/** The seed's "today": the local date when the run starts. The browser clock is fixed to it. */
const now = new Date()
export const TODAY = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`

/** The Supabase settings, which the tests never pass on, so nothing can reach Supabase. */
const SUPABASE_SETTINGS = ['DATABASE_URL', 'SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY', 'ACCOUNTABLE_STATIC']

/**
 * The environment for anything that uses this worker's database: local sign-in as the made-up
 * teammates, never the user's database and never Supabase, even with the settings in .env.
 */
export function workerEnv(extra: Record<string, string> = {}): NodeJS.ProcessEnv {
  if (path.resolve(E2E_DB) === path.resolve('data/accountable.db'))
    throw new Error('The tests must never use data/accountable.db')
  const env: NodeJS.ProcessEnv = { ...process.env, ACCOUNTABLE_DB: E2E_DB, ACCOUNTABLE_AUTH: 'local', ...extra }
  for (const name of SUPABASE_SETTINGS) delete env[name]
  return env
}

/** The made-up teammates, as local sign-in knows them. */
export const PRIYA = { id: 'local-priya', name: 'Priya Shah' }
export const TOM = { id: 'local-tom', name: 'Tom Ellis' }
export const LOCAL_TOKEN_KEY = 'accountable.localToken'

const tokens = new Map<string, string>()

/** A teammate's token from this worker's backend. The key it's signed with lives beside the
 * worker's database, so it stays good when the backend restarts. */
export async function tokenFor(api: string, teammateId = PRIYA.id): Promise<string> {
  const known = tokens.get(teammateId)
  if (known) return known
  const response = await fetch(`${api}/api/local-sign-in`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_id: teammateId }),
  })
  const { token } = (await response.json()) as { token: string }
  tokens.set(teammateId, token)
  return token
}

/** The header for calling the API straight from a test, signed in as Priya Shah. */
export function authHeaders(teammateId = PRIYA.id): Record<string, string> {
  const token = tokens.get(teammateId)
  if (!token) throw new Error(`No token for ${teammateId} yet`)
  return { Authorization: `Bearer ${token}` }
}

/**
 * The project's Python, made by `uv sync`. The tests run it directly rather than through
 * `uv run`: stopping `uv` doesn't stop the Python it started on Windows, which left servers
 * running after the tests. Without the virtualenv, they fall back to `uv run`.
 */
const venvPython = path.resolve('.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python')
function python(args: string[]): [string, string[]] {
  return existsSync(venvPython) ? [venvPython, args] : ['uv', ['run', 'python', ...args]]
}

/** Resets this worker's database to the sample data (or the large data). */
export function reseed({ large = false } = {}) {
  const [command, args] = python(['-m', 'accountable.seed', '--today', TODAY, ...(large ? ['--large'] : [])])
  execFileSync(command, args, { env: workerEnv(), stdio: 'pipe' })
}

/** Call at the top of a spec file: reseeds before the file's tests run. */
export function freshData(options: { large?: boolean } = {}) {
  base.beforeAll(() => reseed(options))
}

function isFree(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const probe = net.createServer()
    probe.once('error', () => resolve(false))
    probe.once('listening', () => probe.close(() => resolve(true)))
    probe.listen(port, '127.0.0.1')
  })
}

/** A free port for this worker, from its own range of 20 so workers never race for the same one. */
export async function workerPort(base: number): Promise<number> {
  const start = base + slot * 20
  for (let port = start; port < start + 20; port++) if (await isFree(port)) return port
  throw new Error(`No free port from ${start}`)
}

/** Has it stopped? On Linux and Mac, a process ended by a signal has a signal code and no exit code. */
function hasStopped(server: ChildProcess): boolean {
  return server.exitCode !== null || server.signalCode !== null
}

/** Waits until a server's URL answers. Fails at once, with what it printed, if it stops. */
async function waitFor(server: ChildProcess, url: string, seconds = 60) {
  let output = ''
  server.stderr?.on('data', (chunk) => (output += chunk))
  for (let i = 0; i < seconds * 10; i++) {
    if (hasStopped(server)) throw new Error(`The server for ${url} stopped:\n${output}`)
    try {
      if ((await fetch(url)).ok) return
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 100))
  }
  await stop(server)
  throw new Error(`${url} didn't answer within ${seconds} seconds:\n${output}`)
}

/** Stops a server and anything it started. */
export async function stop(server: ChildProcess) {
  if (hasStopped(server) || server.pid === undefined) return
  const exited = new Promise((r) => server.once('exit', r))
  // On Windows, killing a process leaves its children running, so end the whole tree.
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(server.pid), '/T', '/F'], { stdio: 'ignore' })
  else server.kill()
  await exited
}

/** Starts the backend on a port, against this worker's database. */
export async function startBackend(port: number): Promise<ChildProcess> {
  const [command, args] = python([
    '-m',
    'uvicorn',
    'accountable.main:app',
    '--host',
    '127.0.0.1',
    '--port',
    String(port),
  ])
  const server = spawn(command, args, {
    env: workerEnv(),
    stdio: ['ignore', 'ignore', 'pipe'],
  })
  await waitFor(server, `http://127.0.0.1:${port}/api/health`)
  server.stderr?.resume() // keep reading what it prints, so it never blocks on a full pipe
  return server
}

/** Serves the production build that global setup made, passing /api on to this worker's backend. */
async function startFrontend(port: number, apiPort: number): Promise<ChildProcess> {
  // Node runs Vite directly, with no shell between, so stopping it stops the server too.
  // Vite allows one preview server per project unless told otherwise; each worker needs its own.
  const vite = path.resolve('node_modules/vite/bin/vite.js')
  const server = spawn(process.execPath, [vite, 'preview', '--port', String(port), '--strictPort', '--bypass-lock'], {
    cwd: path.resolve('frontend'),
    env: workerEnv({ ACCOUNTABLE_API_PORT: String(apiPort) }),
    stdio: ['ignore', 'ignore', 'pipe'],
  })
  await waitFor(server, `http://127.0.0.1:${port}/`)
  server.stderr?.resume()
  return server
}

/** Fails the test if the browser's console logs an error, and fixes the clock to TODAY. */
export const test = base.extend<
  { consoleErrors: string[]; allowedConsoleErrors: RegExp[]; signedInAs: string | null },
  { servers: { web: string; api: string } }
>({
  /** This worker's servers, started once when the worker starts and stopped when it ends. */
  servers: [
    async ({}, use) => {
      reseed()
      const apiPort = await workerPort(8800)
      const api = await startBackend(apiPort)
      let web: ChildProcess | undefined
      try {
        const webPort = await workerPort(5300)
        web = await startFrontend(webPort, apiPort)
        const apiUrl = `http://127.0.0.1:${apiPort}`
        await Promise.all([tokenFor(apiUrl, PRIYA.id), tokenFor(apiUrl, TOM.id)])
        await use({ web: `http://127.0.0.1:${webPort}`, api: apiUrl })
      } finally {
        // Stopped even when the frontend didn't start, so no server outlives the run.
        await Promise.all([web && stop(web), stop(api)])
      }
    },
    { scope: 'worker', auto: true, timeout: 120_000 },
  ],
  baseURL: async ({ servers }, use) => use(servers.web),
  /** Console errors a test expects, such as a 404 when opening a record that doesn't exist. */
  allowedConsoleErrors: [[], { option: true }],
  /** Who the page is signed in as: Priya Shah unless a test says otherwise, or null for signed out. */
  signedInAs: [PRIYA.id, { option: true }],
  page: async ({ page, signedInAs, servers }, use) => {
    await page.clock.setFixedTime(new Date(`${TODAY}T12:00:00`))
    if (signedInAs) {
      const token = await tokenFor(servers.api, signedInAs)
      // Before the app's own script, on every page load: the session local sign-in keeps.
      await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [LOCAL_TOKEN_KEY, token])
    }
    await use(page)
  },
  consoleErrors: [
    async ({ page, allowedConsoleErrors }, use) => {
      const errors: string[] = []
      page.on('console', (msg) => {
        if (msg.type() === 'error' && !allowedConsoleErrors.some((re) => re.test(msg.text()))) errors.push(msg.text())
      })
      page.on('pageerror', (err) => errors.push(err.message))
      await use(errors)
      expect(errors, 'Errors in the browser console').toEqual([])
    },
    { auto: true },
  ],
})

/** A second browser window signed in as another teammate, such as Tom Ellis editing what Priya added. */
export async function pageSignedInAs(browser: Browser, servers: { web: string; api: string }, teammateId: string) {
  const context = await browser.newContext({ baseURL: servers.web })
  const token = await tokenFor(servers.api, teammateId)
  await context.addInitScript(([key, value]) => localStorage.setItem(key, value), [LOCAL_TOKEN_KEY, token])
  const page = await context.newPage()
  await page.clock.setFixedTime(new Date(`${TODAY}T12:00:00`))
  return page
}

/**
 * Where a screenshot for the product owner goes. Only `npm run screenshots` writes them into
 * docs/, so `npm test` and `npm run check` never leave changed PNGs behind in git. Otherwise they
 * go to test-results/, which git ignores, and the steps that take them still run.
 */
export function screenshotPath(docsPath: string): string {
  return process.env.ACCOUNTABLE_SCREENSHOTS === '1' ? docsPath : docsPath.replace(/^docs\//, 'test-results/screenshots/')
}

/** The API, straight from the test, with today's date. */
export async function apiGet<T>(page: Page, path: string): Promise<T> {
  const sep = path.includes('?') ? '&' : '?'
  const response = await page.request.get(`/api${path}${sep}today=${TODAY}`, { headers: authHeaders() })
  expect(response.ok()).toBe(true)
  return (await response.json()) as T
}

export { expect, type Page }
