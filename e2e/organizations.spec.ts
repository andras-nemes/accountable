import { apiGet, expect, freshData, test } from './fixtures'
import { dialog, openSection, rowNames, search, table } from './helpers'

freshData()

test('add, find, sort, edit and delete an organization, with every change kept after a refresh', async ({ page }) => {
  await page.goto('/')
  await openSection(page, 'Organizations')
  await expect(table(page, 'Organizations').locator('tbody tr')).toHaveCount(12)

  // Add, with the required name missing first.
  await page.getByRole('button', { name: 'Add organization' }).click()
  const add = dialog(page, 'Add organization')
  await add.getByRole('button', { name: 'Add organization' }).click()
  await expect(add.getByText('Enter a name')).toBeVisible()
  await expect(add.getByRole('textbox', { name: 'Name', exact: true })).toBeFocused()
  await add.getByRole('textbox', { name: 'Name', exact: true }).fill('Zephyr Analytics')
  await add.getByRole('textbox', { name: 'Website' }).fill('zephyr-analytics.io')
  await add.getByRole('textbox', { name: 'Industry' }).fill('Software')
  await add.getByRole('button', { name: 'Add organization' }).click()
  await expect(add).toBeHidden()
  await expect(table(page, 'Organizations').getByRole('row', { name: 'Zephyr Analytics' })).toBeVisible()

  // Find it by search.
  await search(page, 'Search organizations', 'zephyr')
  expect(await rowNames(page, 'Organizations')).toEqual(['Zephyr Analytics'])
  await expect(page.getByTestId('result-count')).toHaveText('1 result')
  await search(page, 'Search organizations', 'SOFTWARE')
  expect(await rowNames(page, 'Organizations')).toEqual(['Zephyr Analytics'])
  await search(page, 'Search organizations', '')

  // Sort by a column, both ways.
  const nameHeader = table(page, 'Organizations').getByRole('columnheader', { name: /Name/ })
  await expect(nameHeader).toHaveAttribute('aria-sort', 'ascending')
  await nameHeader.getByRole('button').click()
  await expect(nameHeader).toHaveAttribute('aria-sort', 'descending')
  await expect.poll(() => rowNames(page, 'Organizations').then((r) => r[0])).toBe('Zephyr Analytics')
  const valueHeader = table(page, 'Organizations').getByRole('columnheader', { name: /Open value/ })
  await valueHeader.getByRole('button').click()
  await valueHeader.getByRole('button').click()
  await expect(valueHeader).toHaveAttribute('aria-sort', 'descending')
  const rows = await apiGet<{ items: { name: string }[] }>(page, '/organizations?sort=open_value&order=desc')
  await expect.poll(() => rowNames(page, 'Organizations').then((r) => r[0])).toBe(rows.items[0].name)

  // Edit.
  await page.getByRole('button', { name: 'Edit Zephyr Analytics' }).click()
  const edit = dialog(page, 'Edit Zephyr Analytics')
  await expect(edit.getByRole('textbox', { name: 'Website' })).toHaveValue('https://zephyr-analytics.io')
  await edit.getByRole('textbox', { name: 'Industry' }).fill('Data and analytics')
  await edit.getByRole('button', { name: 'Save changes' }).click()
  await expect(edit).toBeHidden()
  await expect(page.getByRole('row', { name: 'Zephyr Analytics' })).toContainText('Data and analytics')

  // Still there after a refresh.
  await page.reload()
  await search(page, 'Search organizations', 'zephyr')
  await expect(page.getByRole('row', { name: 'Zephyr Analytics' })).toContainText('Data and analytics')

  // Delete.
  await page.getByRole('button', { name: 'Delete Zephyr Analytics' }).click()
  const ask = page.getByRole('alertdialog', { name: 'Delete Zephyr Analytics?' })
  await expect(ask).toContainText('It has no contacts or deals.')
  await ask.getByRole('button', { name: 'Delete organization' }).click()
  await expect(ask).toBeHidden()
  await expect(page.getByTestId('result-count')).toHaveText('0 results')
  await page.reload()
  await search(page, 'Search organizations', 'zephyr')
  await expect(page.getByTestId('result-count')).toHaveText('0 results')
})

test('deleting an organization keeps its contacts and deals, with no organization', async ({ page }) => {
  const orgs = await apiGet<{ items: { id: number; name: string; contacts: number }[] }>(page, '/organizations?q=Kestrel')
  const kestrel = orgs.items[0]
  const impact = await apiGet<{ contacts: number; deals: number }>(page, `/organizations/${kestrel.id}/delete-impact`)
  const before = await apiGet<{ contacts: { id: number }[]; deals: { id: number }[] }>(page, `/organizations/${kestrel.id}`)

  await page.goto('/organizations')
  await page.getByRole('button', { name: 'Delete Kestrel Logistics' }).click()
  const ask = page.getByRole('alertdialog', { name: 'Delete Kestrel Logistics?' })
  await expect(ask).toContainText(`Its ${impact.contacts} contacts and ${impact.deals} deals will be kept, with no organization.`)
  await ask.getByRole('button', { name: 'Delete organization' }).click()
  await expect(page.getByRole('row', { name: 'Kestrel Logistics' })).toHaveCount(0)

  for (const contact of before.contacts) {
    const kept = await apiGet<{ organization: unknown }>(page, `/contacts/${contact.id}`)
    expect(kept.organization).toBeNull()
  }
  for (const deal of before.deals) {
    const kept = await apiGet<{ organization: unknown }>(page, `/deals/${deal.id}`)
    expect(kept.organization).toBeNull()
  }
})
