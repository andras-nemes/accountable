import { expect, freshData, test } from './fixtures'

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


test('the header search is on every page, and finds each kind of record by part of a name in any case', async ({
  page,
}) => {
  const searches: [string, RegExp][] = [
    ['KESTR', /^Kestrel Logistics/],
    ['okaf', /^Dana Okafor/],
    ['Scann', /^Warehouse scanners/],
  ]
  let place: { x: number; y: number; width: number } | null = null
  for (const path of ['/', '/organizations', '/contacts', '/deals', '/pipeline', '/organizations/1']) {
    await page.goto(path)
    const box = page
      .locator('header.page-header')
      .getByRole('searchbox', { name: 'Search organizations, contacts and deals' })
    await expect(box).toBeVisible()
    // In the same place on every page, record pages with a breadcrumb included.
    const here = (await box.boundingBox())!
    place ??= here
    expect({ x: here.x, y: here.y, width: here.width }, path).toEqual({ x: place.x, y: place.y, width: place.width })
    for (const [text, name] of searches) {
      await box.fill(text)
      await expect(page.getByRole('region', { name: 'Search results' }).getByRole('link', { name })).toBeVisible()
    }
  }
})
