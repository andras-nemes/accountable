import { expect, reseed, screenshotPath, TODAY, test, type Page } from './fixtures'
import { search } from './helpers'
import { cardNames, column, dragAndSave } from './pipelineHelpers'

/**
 * A salesperson's day, through every section and action, with a screenshot of each screen
 * saved to docs/walkthrough/ for the product owner to review. The console must stay clear.
 */
test.beforeAll(() => reseed())
test.setTimeout(240_000)

let shot = 0
async function snap(page: Page, name: string) {
  shot += 1
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(250) // let charts and menus finish drawing
  await page.screenshot({
    path: screenshotPath(`docs/walkthrough/${String(shot).padStart(2, '0')}-${name}.png`),
    fullPage: true,
  })
}

const nav = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click()

test('a walk through every section and action', async ({ page }) => {
  // 1. The dashboard.
  await page.goto('/')
  await expect(page.getByTestId('headline-open-value')).toBeVisible()
  await snap(page, 'dashboard')

  // 2. Organizations: search, add (with a missing name first), open, delete question.
  await nav(page, 'Organizations')
  await expect(page.getByTestId('result-count')).toHaveText('12 results')
  await snap(page, 'organizations')
  await page.getByRole('button', { name: 'Add organization' }).click()
  const addOrg = page.getByRole('dialog', { name: 'Add organization' })
  await addOrg.getByRole('button', { name: 'Add organization' }).click()
  await expect(addOrg.getByText('Enter a name')).toBeVisible()
  await snap(page, 'add-organization-needs-a-name')
  await addOrg.getByRole('textbox', { name: 'Name', exact: true }).fill('Granite Harbour Hotels')
  await addOrg.getByRole('textbox', { name: 'Website' }).fill('graniteharbour.com')
  await addOrg.getByRole('textbox', { name: 'Industry' }).fill('Hospitality')
  await addOrg.getByRole('button', { name: 'Add organization' }).click()
  await expect(addOrg).toBeHidden()
  await search(page, 'Search organizations', 'hospitality')
  await snap(page, 'organizations-search')
  await page.getByRole('row', { name: 'Larkspur Hotels' }).click()
  await expect(page.getByRole('heading', { name: 'Details' })).toBeVisible()
  await snap(page, 'organization-page')
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByRole('alertdialog')).toContainText('will be kept, with no organization')
  await snap(page, 'delete-organization-question')
  await page.getByRole('button', { name: 'Cancel' }).click()

  // 3. Contacts: filter by status, add a lead, open a contact and log a call with a follow-up.
  await nav(page, 'Contacts')
  await page.getByRole('group', { name: 'Filter by status' }).getByRole('button', { name: 'Lead' }).click()
  await expect(page.getByRole('table', { name: 'Contacts' }).locator('tbody tr').first()).toContainText('Lead')
  await snap(page, 'contacts-leads')
  await page.getByRole('button', { name: 'Add contact' }).click()
  const addContact = page.getByRole('dialog', { name: 'Add contact' })
  await addContact.getByRole('textbox', { name: 'Name', exact: true }).fill('Noor Haddad')
  await addContact.getByRole('textbox', { name: 'Email' }).fill('noor@graniteharbour.com')
  await addContact.getByRole('textbox', { name: 'Job title' }).fill('Operations manager')
  await addContact.getByRole('combobox', { name: 'Organization' }).selectOption({ label: 'Granite Harbour Hotels' })
  await snap(page, 'add-contact')
  await addContact.getByRole('button', { name: 'Add contact' }).click()
  await expect(addContact).toBeHidden()
  await search(page, 'Search contacts', 'noor')
  await page.getByRole('row', { name: 'Noor Haddad' }).click()
  await page.getByRole('button', { name: 'Log activity' }).click()
  const log = page.getByRole('dialog', { name: /Log activity/ })
  await log.getByRole('textbox', { name: 'Description' }).fill('Intro call. Interested in guest wifi for two hotels.')
  await log.getByLabel('Follow-up date').fill(TODAY)
  await log.getByRole('button', { name: 'Log activity' }).click()
  await expect(log).toBeHidden()
  await snap(page, 'contact-page-timeline')

  // 4. Deals: add a deal for the new contact, see a late deal, open a deal and edit its stage.
  await nav(page, 'Deals')
  await page.getByRole('button', { name: 'Add deal' }).click()
  const addDeal = page.getByRole('dialog', { name: 'Add deal' })
  await addDeal.getByRole('textbox', { name: 'Name', exact: true }).fill('Guest wifi, two hotels')
  await addDeal.getByRole('combobox', { name: 'Organization' }).selectOption({ label: 'Granite Harbour Hotels' })
  await addDeal.getByRole('combobox', { name: 'Main contact' }).selectOption({ label: 'Noor Haddad' })
  await addDeal.getByRole('textbox', { name: 'Value, US dollars' }).fill('38000')
  await addDeal.getByLabel('Close date').fill('2027-02-26')
  await addDeal.getByRole('button', { name: 'Add deal' }).click()
  await expect(addDeal).toBeHidden()
  await snap(page, 'deals')
  await search(page, 'Search deals', 'Brand refresh')
  await page.getByRole('row', { name: 'Brand refresh' }).click()
  await expect(page.getByText(/Late by \d+ days/)).toBeVisible()
  await snap(page, 'deal-page-late')
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  const edit = page.getByRole('dialog', { name: 'Edit Brand refresh' })
  await edit.getByRole('combobox', { name: 'Stage' }).selectOption('negotiation')
  await expect(edit.getByRole('textbox', { name: 'Probability, %' })).toHaveValue('75')
  await snap(page, 'edit-deal-stage')
  await edit.getByRole('button', { name: 'Save changes' }).click()
  await expect(edit).toBeHidden()
  await page.getByRole('button', { name: 'Move to stage' }).click()
  await expect(page.getByRole('menu')).toBeVisible()
  await snap(page, 'move-to-stage-menu')
  await page.keyboard.press('Escape')

  // 5. Pipeline: the board, a drag to Won, and a deal added straight into a column.
  await nav(page, 'Pipeline')
  await expect(page.locator('li.card').first()).toBeVisible()
  await snap(page, 'pipeline')
  await dragAndSave(page, 'Guest wifi, two hotels', column(page, 'won').locator('li.card').first(), 'top')
  expect((await cardNames(page, 'won'))[0]).toBe('Guest wifi, two hotels')
  await snap(page, 'pipeline-after-a-win')
  await page.getByRole('button', { name: 'Add deal in Qualified' }).click()
  const quick = page.getByRole('form', { name: 'New deal in Qualified' })
  await quick.getByRole('textbox', { name: 'Name', exact: true }).fill('Conference wifi')
  await quick.getByRole('textbox', { name: 'Value, US dollars' }).fill('9500')
  await snap(page, 'pipeline-add-deal')
  await quick.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(quick).toBeHidden()

  // 6. Back to the dashboard: the win shows, the new contact is a customer, and the follow-up is done.
  await nav(page, 'Dashboard')
  await expect(page.getByTestId('recent-activity')).toContainText('Moved from New to Won')
  await page.getByRole('tab', { name: /Today/ }).click()
  await snap(page, 'dashboard-after-the-day')
  await page
    .getByRole('checkbox', { name: 'Mark as done: Intro call. Interested in guest wifi for two hotels.' })
    .click()
  await expect(
    page.getByRole('tabpanel').getByText('Intro call. Interested in guest wifi for two hotels.'),
  ).toHaveCount(0)
  await nav(page, 'Contacts')
  await search(page, 'Search contacts', 'noor')
  await expect(page.getByRole('row', { name: 'Noor Haddad' })).toContainText('Customer')
  await snap(page, 'contact-now-a-customer')

  // Who added her, on her page, then the user menu, then signing out to the sign-in screen.
  await page.getByRole('row', { name: 'Noor Haddad' }).click()
  await expect(page.getByText(/Added by .+ on /)).toBeVisible()
  await snap(page, 'contact-page-added-by')
  await page.getByRole('button', { name: 'Account: Priya Shah' }).click()
  await expect(page.getByRole('menuitemradio', { name: 'System' })).toBeVisible()
  await snap(page, 'user-menu')
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await expect(page.getByText('Sign in as')).toBeVisible()
  await snap(page, 'sign-in')
})
