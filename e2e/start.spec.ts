import { expect, freshData, test } from './fixtures'
import { openSection } from './helpers'

freshData()

test('the app opens on the dashboard with sample data', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle('Dashboard · Accountable')
  await expect(page.getByRole('heading', { level: 1, name: /^Dashboard/ })).toBeVisible()
  await expect(page.getByTestId('headline-open-value')).toHaveText(/^\$[1-9]/)
  await expect(page.getByTestId('recent-activity').getByRole('listitem')).toHaveCount(10)
  const nav = page.getByRole('navigation', { name: 'Main' })
  await expect(nav.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused()
})

test('every section shows records', async ({ page }) => {
  await page.goto('/')
  for (const [section, table] of [['Organizations', 'Organizations'], ['Contacts', 'Contacts'], ['Deals', 'Deals']]) {
    await openSection(page, section)
    await expect(page.getByRole('table', { name: table }).locator('tbody tr[aria-label]')).not.toHaveCount(0)
    await expect(page.getByTestId('result-count')).toHaveText(/^[1-9]\d* results$/)
  }
  await openSection(page, 'Pipeline')
  await expect(page.locator('li.card').first()).toBeVisible()
  for (const stage of ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']) {
    await expect(page.locator(`section[data-stage="${stage}"] li.card`).first()).toBeVisible()
  }
})

test('each section and record has its own address', async ({ page }) => {
  await page.goto('/contacts')
  await page.getByRole('row').nth(1).click()
  await expect(page).toHaveURL(/\/contacts\/\d+$/)
  const url = page.url()
  await page.reload()
  await expect(page).toHaveURL(url)
  await page.goBack()
  await expect(page).toHaveURL(/\/contacts$/)
  await page.goForward()
  await expect(page).toHaveURL(url)
})
