import { spawnSync, type ChildProcess } from 'node:child_process'
import {
  authHeaders,
  expect,
  freshData,
  LOCAL_TOKEN_KEY,
  startBackend,
  stop,
  TODAY,
  test,
  workerEnv,
  workerPort,
} from './fixtures'

freshData()

/** A second backend on this worker's database, started and stopped by the tests. */
let PORT = 0
let base = ''
test.beforeAll(async () => {
  PORT = await workerPort(9300)
  base = `http://127.0.0.1:${PORT}/api`
})
const env = workerEnv()

/** Every backend a test starts, so one left running by a failed test is still stopped. */
const running: ChildProcess[] = []
async function restart(): Promise<ChildProcess> {
  const server = await startBackend(PORT)
  running.push(server)
  return server
}
test.afterEach(async () => {
  await Promise.all(running.splice(0).map(stop))
})

test('changes are still there after the backend restarts', async () => {
  let server = await restart()
  const created = await (
    await fetch(`${base}/organizations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ name: 'Restart Test Ltd' }),
    })
  ).json()
  await stop(server)

  server = await restart()
  const again = await (
    await fetch(`${base}/organizations/${created.id}?today=${TODAY}`, { headers: authHeaders() })
  ).json()
  expect(again.name).toBe('Restart Test Ltd')
  await stop(server)
})

test('changes made in the browser are still there after a restart', async ({ page }) => {
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'Add organization' }).click()
  const add = page.getByRole('dialog', { name: 'Add organization' })
  await add.getByRole('textbox', { name: 'Name', exact: true }).fill('Kept After Restart')
  await add.getByRole('button', { name: 'Add organization' }).click()
  await expect(add).toBeHidden()

  const server = await restart()
  const found = await (await fetch(`${base}/organizations?q=Kept After Restart`, { headers: authHeaders() })).json()
  expect(found.total).toBe(1)
  await stop(server)
})

test('npm run seed brings back the sample data', async ({ page }) => {
  await page.request.post('/api/organizations', { data: { name: 'Gone After Seed' }, headers: authHeaders() })
  const result = spawnSync(`npm run seed -- --today ${TODAY}`, { env, shell: true, encoding: 'utf8' })
  expect(result.status, result.stderr).toBe(0)
  await page.goto('/organizations')
  await expect(page.getByTestId('result-count')).toHaveText('12 results')
  const found = await (
    await page.request.get('/api/organizations?q=Gone After Seed', { headers: authHeaders() })
  ).json()
  expect(found.total).toBe(0)
})

test('you stay signed in when the backend restarts', async ({ page }) => {
  await page.goto('/organizations')
  const token = await page.evaluate((key) => localStorage.getItem(key), LOCAL_TOKEN_KEY)
  const server = await restart()
  const me = await fetch(`${base}/me`, { headers: { Authorization: `Bearer ${token}` } })
  expect(me.status).toBe(200)
  expect((await me.json()).name).toBe('Priya Shah')
  await stop(server)
})
