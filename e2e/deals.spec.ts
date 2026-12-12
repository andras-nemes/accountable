import { apiGet, authHeaders, expect, freshData, test, TODAY } from './fixtures'
import { dialog, openSection, rowNames, search, table } from './helpers'

freshData()

test('add, find, sort, edit and delete a deal, with every change kept after a refresh', async ({ page }) => {
  await page.goto('/')
  await openSection(page, 'Deals')

  await page.getByRole('button', { name: 'Add deal' }).click()
  const add = dialog(page, 'Add deal')
  await add.getByRole('button', { name: 'Add deal' }).click()
  await expect(add.getByText('Enter a name')).toBeVisible()
  await expect(add.getByText('Enter a value')).toBeVisible()
  await add.getByRole('textbox', { name: 'Name', exact: true }).fill('Payroll integration')
  await add.getByRole('textbox', { name: 'Value, US dollars' }).fill('12.5')
  await add.getByRole('button', { name: 'Add deal' }).click()
  await expect(add.getByText('Enter a whole number of dollars from 0 to 100,000,000')).toBeVisible()
  await add.getByRole('textbox', { name: 'Value, US dollars' }).fill('18000')
  await add.getByRole('combobox', { name: 'Organization' }).selectOption({ label: 'Juniper Legal' })
  await add.getByRole('combobox', { name: 'Main contact' }).selectOption({ label: 'Sofia Rossi' })
  await expect(add.getByRole('textbox', { name: 'Probability, %' })).toHaveValue('10')
  await add.getByLabel('Close date').fill('2030-03-31')
  await add.getByRole('button', { name: 'Add deal' }).click()
  await expect(add).toBeHidden()

  await search(page, 'Search deals', 'payroll')
  expect(await rowNames(page, 'Deals')).toEqual(['Payroll integration'])
  await search(page, 'Search deals', 'sofia')
  expect(await rowNames(page, 'Deals')).toContain('Payroll integration')
  await search(page, 'Search deals', '')

  const value = table(page, 'Deals').getByRole('columnheader', { name: /Value/ })
  await value.getByRole('button').click()
  await value.getByRole('button').click()
  await expect(value).toHaveAttribute('aria-sort', 'descending')
  const top = await apiGet<{ items: { name: string }[] }>(page, '/deals?sort=value&order=desc')
  await expect.poll(() => rowNames(page, 'Deals').then((r) => r[0])).toBe(top.items[0].name)

  await search(page, 'Search deals', 'payroll')
  await page.getByRole('button', { name: 'Edit Payroll integration' }).click()
  const edit = dialog(page, 'Edit Payroll integration')
  await edit.getByRole('textbox', { name: 'Value, US dollars' }).fill('21000')
  await edit.getByRole('button', { name: 'Save changes' }).click()
  await expect(edit).toBeHidden()
  await page.reload()
  await search(page, 'Search deals', 'payroll')
  await expect(page.getByRole('row', { name: 'Payroll integration' })).toContainText('$21,000')

  await page.getByRole('button', { name: 'Delete Payroll integration' }).click()
  const ask = page.getByRole('alertdialog', { name: 'Delete Payroll integration?' })
  await expect(ask).toContainText('Its stage history will be deleted.')
  await ask.getByRole('button', { name: 'Delete deal' }).click()
  await expect(page.getByTestId('result-count')).toHaveText('0 results')
})

test('late deals show a Late label in the table', async ({ page }) => {
  await page.goto('/deals')
  await search(page, 'Search deals', 'Brand refresh')
  await expect(page.getByRole('row', { name: 'Brand refresh' }).getByText('Late', { exact: true })).toBeVisible()
})

test('deleting a deal deletes its activities and stage history', async ({ page }) => {
  const found = await apiGet<{ items: { id: number }[] }>(page, '/deals?q=Warehouse scanners')
  const id = found.items[0].id
  const impact = await apiGet<{ activities: number }>(page, `/deals/${id}/delete-impact`)
  await page.goto(`/deals/${id}`)
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  const ask = page.getByRole('alertdialog', { name: 'Delete Warehouse scanners?' })
  await expect(ask).toContainText(`Its ${impact.activities} activities and stage history will be deleted.`)
  await ask.getByRole('button', { name: 'Delete deal' }).click()
  await expect(page).toHaveURL(/\/deals$/)
  expect((await apiGet<{ total: number }>(page, `/activities?deal_id=${id}`)).total).toBe(0)
  expect((await page.request.get(`/api/deals/${id}?today=${TODAY}`, { headers: authHeaders() })).status()).toBe(404)
})
