import { expect, freshData, test } from './fixtures'
import { cardNames, column } from './pipelineHelpers'

freshData()

test("the dashboard's header search finds organizations, contacts and deals, and opens them", async ({ page }) => {
  await page.goto('/')
  const box = page.getByRole('searchbox', { name: 'Search organizations, contacts and deals' })
  await box.fill('kestrel')
  const results = page.getByRole('region', { name: 'Search results' })
  await expect(results.getByRole('link', { name: /^Kestrel Logistics/ })).toBeVisible()
  await expect(results.getByRole('link', { name: /^Dana Okafor/ })).toBeVisible()
  await expect(results.getByRole('link', { name: /^Warehouse scanners/ })).toBeVisible()

  // The arrow keys move into the results, Enter opens one.
  await box.press('ArrowDown')
  await expect(results.getByRole('link').first()).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/organizations\/\d+$/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Kestrel Logistics')
})

test('the header search says when nothing matches, and Escape closes it', async ({ page }) => {
  await page.goto('/')
  const box = page.getByRole('searchbox', { name: 'Search organizations, contacts and deals' })
  await box.fill('zzzz nothing')
  await expect(page.getByRole('region', { name: 'Search results' })).toContainText('Nothing matches')
  await box.press('Escape')
  await expect(page.getByRole('region', { name: 'Search results' })).toBeHidden()
  await expect(box).toBeFocused()
})

test('Find a deal narrows the board to matching cards', async ({ page }) => {
  await page.goto('/pipeline')
  await expect(page.locator('li.card').first()).toBeVisible()
  await page.getByRole('searchbox', { name: 'Find a deal' }).fill('pepper')
  await expect.poll(() => cardNames(page, 'qualified')).toEqual(['Store rollout, phase 1'])
  expect(await cardNames(page, 'negotiation')).toEqual(['Multi-site licence'])
  expect(await cardNames(page, 'new')).toEqual([])
  // The column figures still count the whole stage.
  await expect(column(page, 'new').getByRole('heading')).toContainText('3')
  await page.getByRole('searchbox', { name: 'Find a deal' }).fill('')
  await expect(column(page, 'new').locator('li.card')).toHaveCount(3)
})

test('the header search is on every page, and finds each kind of record by part of a name in any case', async ({
  page,
}) => {
  const searches: [string, RegExp][] = [
    ['KESTR', /^Kestrel Logistics/],
    ['okaf', /^Dana Okafor/],
    ['Scann', /^Warehouse scanners/],
  ]
  for (const path of ['/', '/organizations', '/contacts', '/deals', '/pipeline', '/organizations/1']) {
    await page.goto(path)
    const box = page
      .locator('header.page-header')
      .getByRole('searchbox', { name: 'Search organizations, contacts and deals' })
    await expect(box).toBeVisible()
    for (const [text, name] of searches) {
      await box.fill(text)
      await expect(page.getByRole('region', { name: 'Search results' }).getByRole('link', { name })).toBeVisible()
    }
  }
})
