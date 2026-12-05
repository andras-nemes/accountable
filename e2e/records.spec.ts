import { apiGet, expect, freshData, test } from './fixtures'
import { rowNames } from './helpers'

freshData()

test('contacts can be filtered by each status', async ({ page }) => {
  await page.goto('/contacts')
  const filter = page.getByRole('group', { name: 'Filter by status' })
  for (const [label, status] of [['Lead', 'lead'], ['Qualified', 'qualified'], ['Customer', 'customer']] as const) {
    await filter.getByRole('button', { name: label }).click()
    await expect(filter.getByRole('button', { name: label })).toHaveAttribute('aria-pressed', 'true')
    const expected = await apiGet<{ total: number; items: { name: string }[] }>(page, `/contacts?status=${status}`)
    await expect(page.getByTestId('result-count')).toHaveText(`${expected.total} results`)
    await expect.poll(() => rowNames(page, 'Contacts')).toEqual(expected.items.map((i) => i.name))
    const badges = await page.getByRole('table', { name: 'Contacts' }).locator('tbody tr td:nth-child(6)').allTextContents()
    expect(new Set(badges)).toEqual(new Set([label]))
  }
  await filter.getByRole('button', { name: 'All' }).click()
  const all = await apiGet<{ total: number }>(page, '/contacts')
  await expect(page.getByTestId('result-count')).toHaveText(`${all.total} results`)
})

test("an organization's page shows its contacts and deals, with working links", async ({ page }) => {
  await page.goto('/organizations')
  await page.getByRole('row', { name: 'Halden Engineering' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Halden Engineering')
  const contacts = page.getByRole('region', { name: /Contacts/ })
  const deals = page.getByRole('region', { name: /Deals/ })
  await expect(contacts.getByRole('link', { name: 'Marcus Hale' })).toBeVisible()
  await expect(deals.getByRole('link', { name: 'Three-year renewal' })).toBeVisible()

  await contacts.getByRole('link', { name: 'Marcus Hale' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Marcus Hale')
  const details = page.getByRole('region', { name: 'Details' })
  await expect(details.getByRole('link', { name: 'Halden Engineering' })).toBeVisible()
  const theirDeals = page.getByRole('region', { name: /Deals/ })
  await expect(theirDeals.getByRole('link', { name: 'Three-year renewal' })).toBeVisible()

  await theirDeals.getByRole('link', { name: 'Three-year renewal' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Three-year renewal')
  await expect(details.getByRole('link', { name: 'Marcus Hale' })).toBeVisible()
  await details.getByRole('link', { name: 'Halden Engineering' }).click()
  await expect(page).toHaveURL(/\/organizations\/\d+$/)

  // Back and forward work.
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Three-year renewal')
})

test("adding from an organization's page fills in the organization", async ({ page }) => {
  await page.goto('/organizations')
  await page.getByRole('row', { name: 'Fernhill Dental' }).click()
  await page.getByRole('button', { name: 'Add contact' }).click()
  const add = page.getByRole('dialog', { name: 'Add a contact at Fernhill Dental' })
  await expect(add.getByRole('combobox', { name: 'Organization' })).toHaveValue(/\d+/)
  await add.getByRole('textbox', { name: 'Name', exact: true }).fill('Grace Oduya')
  await add.getByRole('button', { name: 'Add contact' }).click()
  await expect(page.getByRole('region', { name: /Contacts/ }).getByRole('link', { name: 'Grace Oduya' })).toBeVisible()

  await page.getByRole('button', { name: 'Add deal' }).click()
  const deal = page.getByRole('dialog', { name: 'Add a deal with Fernhill Dental' })
  await deal.getByRole('textbox', { name: 'Name', exact: true }).fill('Second surgery fit-out')
  await deal.getByRole('textbox', { name: 'Value, US dollars' }).fill('9000')
  await deal.getByRole('button', { name: 'Add deal' }).click()
  await expect(page.getByRole('region', { name: /Deals/ }).getByRole('link', { name: 'Second surgery fit-out' })).toBeVisible()
})

test.describe('missing records', () => {
  test.use({ allowedConsoleErrors: [/status of 404/] })

  test('a record that no longer exists says so', async ({ page }) => {
  await page.goto('/deals/99999')
  await expect(page.getByRole('alert')).toContainText('Not found')
  // An address that can't be a record says the same, without asking the backend.
  for (const address of ['/deals/abc', '/contacts/0', '/organizations/1.5']) {
    await page.goto(address)
    await expect(page.getByRole('alert')).toContainText('Not found')
    await expect(page.getByRole('alert')).not.toContainText('whole number')
  }
  await page.goto('/nowhere')
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible()
})
})
