import { apiGet, expect, reseed, TODAY, test } from './fixtures'
import { search } from './helpers'
import { card, cardNames, column, drag, dragAndSave } from './pipelineHelpers'

// Moves change the board, so each test starts from the sample data.
test.beforeEach(async ({ page }) => {
  reseed()
  await page.goto('/pipeline')
  await expect(page.locator('li.card').first()).toBeVisible()
})

test('dragging a card to another column changes its stage and probability, and the Deals table shows both', async ({ page }) => {
  await dragAndSave(page, 'Pilot licence', column(page, 'proposal').locator('li.card').first(), 'bottom')
  expect(await cardNames(page, 'proposal')).toContain('Pilot licence')
  expect(await cardNames(page, 'new')).not.toContain('Pilot licence')

  await page.goto('/deals')
  await search(page, 'Search deals', 'Pilot licence')
  const row = page.getByRole('row', { name: 'Pilot licence' })
  await expect(row).toContainText('Proposal')
  await expect(row).toContainText('50%')
})

test('moving to Won sets the close date to today and makes the main contact a customer', async ({ page }) => {
  await dragAndSave(page, 'Annual support plan', column(page, 'won').locator('li.card').first(), 'top')
  await expect(column(page, 'won').locator('li.card').first()).toContainText('Annual support plan')
  const deal = (await apiGet<{ items: { id: number; close_date: string; probability: number; contact: { id: number } }[] }>(page, '/deals?q=Annual support plan')).items[0]
  expect(deal.close_date).toBe(TODAY)
  expect(deal.probability).toBe(100)
  const contact = await apiGet<{ status: string }>(page, `/contacts/${deal.contact.id}`)
  expect(contact.status).toBe('customer')

  await dragAndSave(page, 'Training package', column(page, 'lost').locator('li.card').first(), 'top')
  const lost = (await apiGet<{ items: { close_date: string; probability: number }[] }>(page, '/deals?q=Training package')).items[0]
  expect(lost).toMatchObject({ close_date: TODAY, probability: 0 })
})

test('a card dropped higher or lower in its own column, or in the middle of another, stays there after a refresh', async ({ page }) => {
  // Lower in its own column: the first card in New goes to the bottom.
  const newCards = await cardNames(page, 'new')
  await dragAndSave(page, newCards[0], column(page, 'new').locator('li.card').last(), 'bottom')
  const lower = [...newCards.slice(1), newCards[0]]
  expect(await cardNames(page, 'new')).toEqual(lower)

  // Higher in its own column: the last card goes to the top.
  await dragAndSave(page, lower[2], column(page, 'new').locator('li.card').first(), 'top')
  const higher = [lower[2], lower[0], lower[1]]
  expect(await cardNames(page, 'new')).toEqual(higher)

  // Into the middle of another column.
  const negotiation = await cardNames(page, 'negotiation')
  await dragAndSave(page, higher[1], column(page, 'negotiation').locator('li.card').nth(1), 'top')
  const middle = await cardNames(page, 'negotiation')
  expect(middle).toEqual([negotiation[0], higher[1], ...negotiation.slice(1)])

  await page.reload()
  await expect(column(page, 'new').locator('li.card')).toHaveCount(2)
  expect(await cardNames(page, 'new')).toEqual([higher[0], higher[2]])
  expect(await cardNames(page, 'negotiation')).toEqual(middle)
})

test('the board and column totals change as soon as the card is dropped', async ({ page }) => {
  const board = await apiGet<{ open: { value: number; expected: number } }>(page, '/pipeline')
  // Hold the save back, to see the figures before it comes back.
  let release: () => void = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/api/deals/*/move*', async (route) => {
    await held
    await route.continue()
  })
  await expect(page.getByTestId('open-value')).toHaveText(`$${board.open.value.toLocaleString('en-US')}`)
  const cardValue = Number((await card(page, 'Three-year renewal').locator('.val').textContent())!.replace(/[^0-9]/g, ''))

  await drag(page, 'Three-year renewal', column(page, 'won').locator('li.card').first(), 'top')
  // The save hasn't come back yet, and the figures have already changed.
  await expect(page.getByTestId('open-value')).toHaveText(`$${(board.open.value - cardValue).toLocaleString('en-US')}`)
  await expect(column(page, 'negotiation').locator('li.card')).toHaveCount(2)
  const saved = page.waitForResponse((r) => r.url().includes('/move'))
  release()
  await saved
  await page.unroute('**/api/deals/*/move*')
  await expect(page.getByTestId('open-value')).toHaveText(`$${(board.open.value - cardValue).toLocaleString('en-US')}`)
})

test.describe('when saving fails', () => {
  test.use({ allowedConsoleErrors: [/status of 500/] })

  test('a failed save puts the card back and says why', async ({ page }) => {
  await page.route('**/api/deals/*/move*', (route) =>
    route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ message: 'Something went wrong while saving. Try again.', fields: {} }) }),
  )
  const before = await cardNames(page, 'qualified')
  await drag(page, before[0], column(page, 'proposal').locator('li.card').first(), 'top')
  await expect(page.getByRole('status').getByText("Couldn't move the deal. Something went wrong while saving. Try again.")).toBeVisible()
  await expect.poll(() => cardNames(page, 'qualified')).toEqual(before)
  })
})

test('a deal added in a column starts at that stage', async ({ page }) => {
  await column(page, 'negotiation').getByRole('button', { name: 'Add deal in Negotiation' }).click()
  const form = page.getByRole('form', { name: 'New deal in Negotiation' })
  await expect(form.getByRole('textbox', { name: 'Name', exact: true })).toBeFocused()
  await form.getByRole('textbox', { name: 'Name', exact: true }).fill('Payroll integration')
  await form.getByRole('textbox', { name: 'Value, US dollars' }).fill('15000')
  await form.getByRole('combobox', { name: 'Organization' }).selectOption({ label: 'Cobalt Freight' })
  await form.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(form).toBeHidden()
  await expect(column(page, 'negotiation').locator('li.card').first()).toContainText('Payroll integration')
  await expect(column(page, 'negotiation').locator('li.card').first()).toContainText('75%')
  const deal = (await apiGet<{ items: { stage: string; probability: number }[] }>(page, '/deals?q=Payroll integration')).items[0]
  expect(deal).toMatchObject({ stage: 'negotiation', probability: 75 })
})

test('late deals show their label', async ({ page }) => {
  const late = card(page, 'Store rollout, phase 1')
  await expect(late).toHaveClass(/late/)
  await expect(late).toContainText('Late by 4 days')
  await expect(late.getByRole('button', { name: /Late by 4 days/ })).toBeVisible()
  await expect(card(page, 'Brand refresh')).toContainText('Late by 7 days')
})

test('Won and Lost show their closed deals and totals', async ({ page }) => {
  const board = await apiGet<{ columns: { stage: string; count: number; value: number }[] }>(page, '/pipeline')
  for (const stage of ['won', 'lost']) {
    const c = board.columns.find((x) => x.stage === stage)!
    await expect(column(page, stage).locator('li.card')).toHaveCount(c.count)
    await expect(page.getByTestId(`column-value-${stage}`)).toHaveText(`$${c.value.toLocaleString('en-US')}`)
  }
})
