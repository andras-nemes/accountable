import { apiGet, expect, reseed, TODAY, test, type Page } from './fixtures'
import { card, column, dragAndSave } from './pipelineHelpers'

interface Dashboard {
  headline: { won_value: number; won_count: number; open_value: number; open_count: number; late_count: number; expected: number; follow_ups: number; overdue: number; due_today: number }
  revenue: { total: number; this_month: number; best_month: { value: number } | null }
  deals_won: { count: number; win_rate: number | null; average: number | null }
  months: { count: number; current: boolean }[]
}

const money = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`

test.beforeEach(() => reseed())

async function figures(page: Page) {
  return apiGet<Dashboard>(page, '/dashboard')
}

test('each headline figure matches the API', async ({ page }) => {
  await page.goto('/')
  const d = await figures(page)
  await expect(page.getByTestId('headline-open-value')).toHaveText(money(d.headline.open_value))
  await expect(page.getByTestId('headline-expected')).toHaveText(money(d.headline.expected))
  await expect(page.getByTestId('headline-open-count')).toHaveText(String(d.headline.open_count))
  await expect(page.getByTestId('headline-late')).toHaveText(String(d.headline.late_count))
  await expect(page.getByTestId('revenue-total')).toHaveText(money(d.revenue.total))
  await expect(page.getByTestId('revenue-this-month')).toHaveText(money(d.revenue.this_month))
  await expect(page.getByTestId('revenue-best')).toHaveText(money(d.revenue.best_month!.value))
  await expect(page.getByTestId('won-count')).toHaveText(String(d.deals_won.count))
  await expect(page.getByTestId('win-rate')).toHaveText(`${Math.round(d.deals_won.win_rate! * 100)}%`)
  await expect(page.getByTestId('average-deal')).toHaveText(money(d.deals_won.average!))
  await expect(page.getByTestId('follow-ups-todo')).toHaveText(
    `${d.headline.follow_ups} to do · ${d.headline.overdue} overdue · ${d.headline.due_today} today`,
  )
  expect(d.headline.won_value).toBe(d.revenue.total)
})

test('a line chart, a bar chart and the pipeline visual are all there', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('revenue-chart').locator('svg .recharts-line').first()).toBeVisible()
  await expect(page.getByTestId('won-chart').locator('svg .recharts-bar-rectangle').first()).toBeVisible()
  await expect(page.getByRole('img', { name: /^Open pipeline by stage/ })).toBeVisible()
  await expect(page.getByRole('img', { name: /^Revenue won by month/ })).toBeVisible()
  await expect(page.getByRole('img', { name: /^Deals won by month/ })).toBeVisible()
  await expect(page.getByRole('img', { name: /^Sales funnel/ })).toBeVisible()
})

test("winning a deal raises revenue won and this month's count", async ({ page }) => {
  const before = await figures(page)
  await page.goto('/pipeline')
  const value = Number((await card(page, 'Multi-site licence').locator('.val').textContent())!.replace(/[^0-9]/g, ''))
  await dragAndSave(page, 'Multi-site licence', column(page, 'won').locator('li.card').first(), 'top')

  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Dashboard' }).click()
  await expect(page.getByTestId('revenue-total')).toHaveText(money(before.revenue.total + value))
  await expect(page.getByTestId('revenue-this-month')).toHaveText(money(before.revenue.this_month + value))
  await expect(page.getByTestId('won-count')).toHaveText(String(before.deals_won.count + 1))
  const after = await figures(page)
  expect(after.months.find((m) => m.current)!.count).toBe(before.months.find((m) => m.current)!.count + 1)
  await expect(page.getByTestId('recent-activity').getByRole('listitem').first()).toContainText('Moved from Negotiation to Won')
})

test('a new follow-up appears under Follow-ups, and marking it done removes it', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Log activity' }).click()
  const form = page.getByRole('dialog', { name: 'Log activity' })
  await form.getByRole('combobox', { name: 'Type' }).selectOption('email')
  await form.getByRole('textbox', { name: 'Description' }).fill('Send Leo the spring menu prices')
  await form.getByRole('button', { name: 'Log activity' }).click()
  await expect(form.getByText('Choose a contact or a deal')).toBeVisible()
  await form.getByRole('combobox', { name: 'Contact' }).selectOption({ label: 'Leo Marchetti' })
  await form.getByLabel('Follow-up date').fill(TODAY)
  await form.getByRole('button', { name: 'Log activity' }).click()
  await expect(form).toBeHidden()

  await page.getByRole('tab', { name: /Today/ }).click()
  const panel = page.getByRole('tabpanel')
  const item = panel.getByRole('listitem').filter({ hasText: 'Send Leo the spring menu prices' })
  await expect(item).toBeVisible()
  await expect(item.getByRole('link', { name: 'Leo Marchetti' })).toBeVisible()
  await expect(page.getByTestId('recent-activity')).toContainText('Send Leo the spring menu prices')

  await item.getByRole('checkbox', { name: 'Mark as done: Send Leo the spring menu prices' }).click()
  await expect(panel.getByText('Send Leo the spring menu prices')).toHaveCount(0)
  const d = await figures(page)
  await expect(page.getByTestId('follow-ups-todo')).toHaveText(`${d.headline.follow_ups} to do · ${d.headline.overdue} overdue · ${d.headline.due_today} today`)
})

test('recent activity links to its records', async ({ page }) => {
  await page.goto('/')
  const first = page.getByTestId('recent-activity').getByRole('listitem').first()
  await first.getByRole('link').click()
  await expect(page).toHaveURL(/\/(deals|contacts)\/\d+$/)
})

test('a late deal on the dashboard is counted in words', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Open pipeline' })).toContainText('running late')
})
