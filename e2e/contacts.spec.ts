import { apiGet, expect, freshData, test } from './fixtures'
import { dialog, openSection, rowNames, search, table } from './helpers'

freshData()

test('add, find, sort, edit and delete a contact, with every change kept after a refresh', async ({ page }) => {
  await page.goto('/')
  await openSection(page, 'Contacts')

  await page.getByRole('button', { name: 'Add contact' }).click()
  const add = dialog(page, 'Add contact')
  await add.getByRole('textbox', { name: 'Email' }).fill('not an email')
  await add.getByRole('button', { name: 'Add contact' }).click()
  await expect(add.getByText('Enter a name')).toBeVisible()
  await expect(add.getByText('Enter a valid email address')).toBeVisible()
  await add.getByRole('textbox', { name: 'Name', exact: true }).fill('Iris Kowalski')
  await add.getByRole('textbox', { name: 'Email' }).fill('iris@summitoutdoor.com')
  await add.getByRole('textbox', { name: 'Job title' }).fill('Head of buying')
  await add.getByRole('combobox', { name: 'Organization' }).selectOption({ label: 'Summit Outdoor' })
  await expect(add.getByRole('combobox', { name: 'Status' })).toHaveValue('lead')
  await add.getByRole('button', { name: 'Add contact' }).click()
  await expect(add).toBeHidden()

  await search(page, 'Search contacts', 'summit')
  expect(await rowNames(page, 'Contacts')).toContain('Iris Kowalski')
  await search(page, 'Search contacts', 'head of BUYING')
  expect(await rowNames(page, 'Contacts')).toEqual(['Iris Kowalski'])
  await search(page, 'Search contacts', '')

  const status = table(page, 'Contacts').getByRole('columnheader', { name: /Status/ })
  await status.getByRole('button').click()
  await expect(status).toHaveAttribute('aria-sort', 'ascending')
  await status.getByRole('button').click()
  await expect(status).toHaveAttribute('aria-sort', 'descending')
  await expect(table(page, 'Contacts').locator('tbody tr').first()).toContainText('Customer')

  await search(page, 'Search contacts', 'iris')
  await page.getByRole('button', { name: 'Edit Iris Kowalski' }).click()
  const edit = dialog(page, 'Edit Iris Kowalski')
  await expect(edit.getByRole('combobox', { name: 'Organization' })).toHaveValue(/\d+/)
  await edit.getByRole('combobox', { name: 'Status' }).selectOption('qualified')
  await edit.getByRole('textbox', { name: 'Phone' }).fill('+1 555 0100')
  await edit.getByRole('button', { name: 'Save changes' }).click()
  await expect(edit).toBeHidden()

  await page.reload()
  await search(page, 'Search contacts', 'iris')
  const row = page.getByRole('row', { name: 'Iris Kowalski' })
  await expect(row).toContainText('Qualified')
  await expect(row).toContainText('+1 555 0100')
  await expect(row).toContainText('Summit Outdoor')

  await page.getByRole('button', { name: 'Delete Iris Kowalski' }).click()
  const ask = page.getByRole('alertdialog', { name: 'Delete Iris Kowalski?' })
  await expect(ask).toContainText('They have no activities to delete.')
  await ask.getByRole('button', { name: 'Delete contact' }).click()
  await expect(page.getByTestId('result-count')).toHaveText('0 results')
  await page.reload()
  await search(page, 'Search contacts', 'iris')
  await expect(page.getByTestId('result-count')).toHaveText('0 results')
})

test('deleting a contact deletes their activities and keeps their deals, with no main contact', async ({ page }) => {
  const found = await apiGet<{ items: { id: number }[] }>(page, '/contacts?q=Dana Okafor')
  const dana = found.items[0].id
  const impact = await apiGet<{ activities: number; deals: number }>(page, `/contacts/${dana}/delete-impact`)
  const detail = await apiGet<{ deals: { id: number }[] }>(page, `/contacts/${dana}`)
  expect(impact.activities).toBeGreaterThan(0)

  await page.goto(`/contacts/${dana}`)
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  const ask = page.getByRole('alertdialog', { name: 'Delete Dana Okafor?' })
  await expect(ask).toContainText(
    `Their ${impact.activities} ${impact.activities === 1 ? 'activity' : 'activities'} will be deleted. Their ${impact.deals} deals will be kept, with no main contact.`,
  )
  await ask.getByRole('button', { name: 'Delete contact' }).click()
  await expect(page).toHaveURL(/\/contacts$/)

  const activities = await apiGet<{ total: number }>(page, `/activities?contact_id=${dana}`)
  expect(activities.total).toBe(0)
  for (const deal of detail.deals) {
    const kept = await apiGet<{ contact: unknown }>(page, `/deals/${deal.id}`)
    expect(kept.contact).toBeNull()
  }
})
