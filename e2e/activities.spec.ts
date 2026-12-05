import { apiGet, expect, freshData, TODAY, test, type Page } from './fixtures'

freshData()

async function findId(page: Page, kind: string, name: string) {
  const found = await apiGet<{ items: { id: number; name: string }[] }>(page, `/${kind}?q=${encodeURIComponent(name)}`)
  return found.items.find((i) => i.name === name)!.id
}

function plusDays(days: number) {
  const [y, m, d] = TODAY.split('-').map(Number)
  const date = new Date(y, m - 1, d + days)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

async function logActivity(page: Page, title: RegExp, type: string, description: string, followUp?: string) {
  await page.getByRole('button', { name: 'Log activity' }).click()
  const form = page.getByRole('dialog', { name: title })
  await form.getByRole('combobox', { name: 'Type' }).selectOption(type)
  await form.getByRole('textbox', { name: 'Description' }).fill(description)
  if (followUp) await form.getByLabel('Follow-up date').fill(followUp)
  await form.getByRole('button', { name: 'Log activity' }).click()
  await expect(form).toBeHidden()
}

const timeline = (page: Page) => page.getByRole('list', { name: 'Timeline, newest first' })

test('an activity and a follow-up logged on a contact appear in their timeline, newest first', async ({ page }) => {
  await page.goto(`/contacts/${await findId(page, 'contacts', 'Amara Obi')}`)
  await logActivity(page, /Log activity with Amara Obi/, 'email', 'Sent the wifi survey dates', plusDays(3))
  const first = timeline(page).getByRole('listitem').first()
  await expect(first).toContainText('Sent the wifi survey dates')
  await expect(first.getByRole('checkbox', { name: /Mark as done/ })).not.toBeChecked()
  const times = await timeline(page).locator('time').evaluateAll((els) => els.map((e) => e.getAttribute('datetime')!))
  expect([...times].sort().reverse()).toEqual(times)
})

test("an activity logged on a deal appears in the deal's timeline and its main contact's", async ({ page }) => {
  const dealId = await findId(page, 'deals', 'Patient portal')
  await page.goto(`/deals/${dealId}`)
  await logActivity(page, /Log activity on Patient portal/, 'call', 'Call: agreed the demo agenda', plusDays(1))
  await expect(timeline(page).getByRole('listitem').first()).toContainText('Call: agreed the demo agenda')

  await page.getByRole('region', { name: 'Details' }).getByRole('link', { name: 'Lena Ortiz' }).click()
  const entry = timeline(page).getByRole('listitem').filter({ hasText: 'Call: agreed the demo agenda' })
  await expect(entry).toBeVisible()
  await expect(entry.getByRole('link', { name: 'Patient portal' })).toBeVisible()
})

test('a stage change appears in both timelines and in recent activity', async ({ page }) => {
  const dealId = await findId(page, 'deals', 'Training package')
  await page.goto(`/deals/${dealId}`)
  await page.getByRole('button', { name: 'Move to stage' }).click()
  await page.getByRole('menuitemradio', { name: /Proposal/ }).click()
  const entry = timeline(page).getByRole('listitem').first()
  await expect(entry).toContainText('Moved from Qualified to Proposal')

  await page.getByRole('region', { name: 'Details' }).getByRole('link', { name: 'Owen Price' }).click()
  await expect(timeline(page).getByRole('listitem').first()).toContainText('Moved from Qualified to Proposal')

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Dashboard' }).click()
  const latest = page.getByTestId('recent-activity').getByRole('listitem').first()
  await expect(latest).toContainText('Moved from Qualified to Proposal')
  await expect(latest.getByRole('link')).toContainText('Training package')
})

test('activities can be edited, marked done and deleted', async ({ page }) => {
  await page.goto(`/contacts/${await findId(page, 'contacts', 'Callum Reid')}`)
  await logActivity(page, /Log activity with Callum Reid/, 'note', 'Wants a call in the new year', plusDays(5))
  await page.getByRole('button', { name: 'Edit activity: Wants a call in the new year' }).click()
  const edit = page.getByRole('dialog', { name: 'Edit activity' })
  await edit.getByRole('textbox', { name: 'Description' }).fill('Wants a call in January')
  await edit.getByRole('button', { name: 'Save changes' }).click()
  await expect(edit).toBeHidden()
  const entry = timeline(page).getByRole('listitem').filter({ hasText: 'Wants a call in January' })
  await expect(entry).toBeVisible()

  await entry.getByRole('checkbox', { name: /Mark as done/ }).check()
  await expect(entry.getByRole('checkbox', { name: /Done/ })).toBeChecked()

  await page.reload()
  await expect(timeline(page).getByRole('listitem').filter({ hasText: 'Wants a call in January' }).getByRole('checkbox')).toBeChecked()

  await page.getByRole('button', { name: 'Delete activity: Wants a call in January' }).click()
  const ask = page.getByRole('alertdialog', { name: 'Delete this activity?' })
  await ask.getByRole('button', { name: 'Delete activity' }).click()
  await expect(timeline(page).getByText('Wants a call in January')).toHaveCount(0)
})
