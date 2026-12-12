import { authHeaders, expect, freshData, TODAY, test, type Page } from './fixtures'
import { column, drag } from './pipelineHelpers'

// About 5,000 contacts, 2,000 deals and 20,000 activities.
freshData({ large: true })

// This worker's backend has only just started. Ask for the dashboard and the pipeline once
// before timing them, as a salesperson's running app would already have done.
test.beforeAll(async ({ servers }) => {
  for (const path of ['/api/dashboard', '/api/pipeline']) {
    const response = await fetch(`${servers.api}${path}?today=${TODAY}`, { headers: authHeaders() })
    expect(response.ok).toBe(true)
  }
})

/** Milliseconds from an action until the screen shows its result. */
async function timed(action: () => Promise<unknown>, done: () => Promise<unknown>): Promise<number> {
  const start = performance.now()
  await action()
  await done()
  return performance.now() - start
}

async function settled(page: Page) {
  await expect(page.locator('table[aria-busy="true"]')).toHaveCount(0, { timeout: 5000 })
}

async function firstRow(page: Page) {
  return page.locator('tbody tr').first().getAttribute('aria-label')
}

test('a table page, a search and a sort each come back in under 300 ms', async ({ page }) => {
  await page.goto('/contacts')
  await expect(page.getByTestId('result-count')).toHaveText('5,000 results')
  // Warm up once, as a salesperson's browser would be.
  await page.getByRole('button', { name: 'Next' }).click()
  await settled(page)

  const before = await firstRow(page)
  const pageTime = await timed(
    () => page.getByRole('button', { name: 'Next' }).click(),
    () => expect.poll(() => firstRow(page), { intervals: [10] }).not.toBe(before),
  )

  const sortBefore = await firstRow(page)
  const sortTime = await timed(
    () => page.getByRole('columnheader', { name: /Email/ }).getByRole('button').click(),
    () => expect.poll(() => firstRow(page), { intervals: [10] }).not.toBe(sortBefore),
  )

  // Search waits for a short pause in typing on purpose; time it from when it asks the backend.
  const searchBox = page.getByRole('searchbox', { name: 'Search contacts', exact: true })
  const request = page.waitForRequest((r) => r.url().includes('q=okafor'))
  await searchBox.fill('okafor')
  await request
  const searchTime = await timed(
    async () => {},
    () =>
      expect.poll(() => page.getByTestId('result-count').textContent(), { intervals: [10] }).not.toBe('5,000 results'),
  )

  console.log(
    `Table page ${pageTime.toFixed(0)} ms, sort ${sortTime.toFixed(0)} ms, search ${searchTime.toFixed(0)} ms`,
  )
  expect(pageTime).toBeLessThan(300)
  expect(sortTime).toBeLessThan(300)
  expect(searchTime).toBeLessThan(300)
})

test('the deals and organizations tables are quick too', async ({ page }) => {
  for (const [path, header] of [
    ['/deals', /Value/],
    ['/organizations', /Open value/],
  ] as const) {
    await page.goto(path)
    await expect(page.locator('tbody tr')).toHaveCount(25)
    const before = await firstRow(page)
    const sortTime = await timed(
      () => page.getByRole('columnheader', { name: header }).getByRole('button').click(),
      () => expect.poll(() => firstRow(page), { intervals: [10] }).not.toBe(before),
    )
    console.log(`${path} sort ${sortTime.toFixed(0)} ms`)
    expect(sortTime).toBeLessThan(300)
  }
})

test('the dashboard shows in under 500 ms', async ({ page }) => {
  await page.goto('/contacts')
  await expect(page.locator('tbody tr[aria-label]').first()).toBeVisible()
  const time = await timed(
    () => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Dashboard' }).click(),
    () => expect(page.getByTestId('headline-open-value')).toBeVisible({ timeout: 5000 }),
  )
  console.log(`Dashboard ${time.toFixed(0)} ms`)
  expect(time).toBeLessThan(500)
})

test('the pipeline loads in under 1 second, and a drag shows the new totals before the save comes back', async ({
  page,
}) => {
  await page.goto('/contacts')
  await expect(page.locator('tbody tr[aria-label]').first()).toBeVisible()
  const time = await timed(
    () => page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Pipeline' }).click(),
    () => expect(column(page, 'negotiation').locator('li.card').first()).toBeVisible({ timeout: 5000 }),
  )
  const cards = await page.locator('li.card').count()
  console.log(`Pipeline ${time.toFixed(0)} ms with ${cards} cards`)
  expect(time).toBeLessThan(1000)
  expect(cards).toBeGreaterThan(300)

  let release: () => void = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/api/deals/*/move*', async (route) => {
    await held
    await route.continue()
  })
  const before = await page.getByTestId('open-value').textContent()
  const name = (await column(page, 'proposal').locator('li.card .card-name').first().textContent())!
  await drag(page, name, column(page, 'won').locator('li.card').first(), 'top')
  await expect(page.getByTestId('open-value')).not.toHaveText(before!)
  release()
  await page.waitForResponse((r) => r.url().includes('/move'))
})
