import { authHeaders, expect, freshData, pageSignedInAs, test, TODAY, TOM } from './fixtures'
import { dialog } from './helpers'

freshData()

type Created = { id: number }

async function add(page: import('./fixtures').Page, path: string, data: object): Promise<Created> {
  const response = await page.request.post(`/api${path}`, { data, headers: authHeaders() })
  expect(response.ok()).toBe(true)
  return (await response.json()) as Created
}

test('every new record and activity says Priya Shah added it', async ({ page }) => {
  const org = await add(page, '/organizations', { name: 'Who Added Ltd' })
  const contact = await add(page, '/contacts', { name: 'Wendy Whoami', organization_id: org.id })
  const deal = await add(page, `/deals?today=${TODAY}`, {
    name: 'Who deal',
    stage: 'proposal',
    value: 4200,
    contact_id: contact.id,
  })
  await add(page, '/activities', {
    type: 'call',
    description: 'Asked who added what',
    occurred_at: `${TODAY}T09:30:00Z`,
    deal_id: deal.id,
  })

  for (const path of [`/organizations/${org.id}`, `/contacts/${contact.id}`, `/deals/${deal.id}`]) {
    await page.goto(path)
    await expect(page.getByText(/Added by Priya Shah on/)).toBeVisible()
  }
  // The activity, in the deal's and the contact's timelines and in recent activity.
  await page.goto(`/deals/${deal.id}`)
  await expect(page.getByRole('listitem').filter({ hasText: 'Asked who added what' })).toContainText('by Priya Shah')
  await page.goto(`/contacts/${contact.id}`)
  await expect(page.getByRole('listitem').filter({ hasText: 'Asked who added what' })).toContainText('by Priya Shah')
  await page.goto('/')
  await expect(
    page.getByTestId('recent-activity').getByRole('listitem').filter({ hasText: 'Asked who added what' }),
  ).toContainText('by Priya Shah')
})

test('after Tom Ellis edits a record, it says he last changed it', async ({ page, browser, servers }) => {
  const org = await add(page, '/organizations', { name: 'Changed By Tom Ltd' })

  const tom = await pageSignedInAs(browser, servers, TOM.id)
  await tom.goto(`/organizations/${org.id}`)
  await tom.getByRole('button', { name: 'Edit' }).click()
  const edit = dialog(tom, 'Edit Changed By Tom Ltd')
  await edit.getByRole('textbox', { name: 'Industry' }).fill('Freight')
  await edit.getByRole('button', { name: 'Save' }).click()
  await expect(edit).toBeHidden()
  await tom.context().close()

  await page.goto(`/organizations/${org.id}`)
  await expect(page.getByText(/Added by Priya Shah on/)).toBeVisible()
  await expect(page.getByText(/Last changed by Tom Ellis on/)).toBeVisible()
})
