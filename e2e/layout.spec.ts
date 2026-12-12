import { authHeaders, expect, freshData, TODAY, test, type Page } from './fixtures'
import { search, startInDarkMode } from './helpers'

/**
 * The narrowest screen the spec supports, 1280px, with the large data's big totals: nothing
 * runs out of its box or makes the page scroll sideways, in either mode.
 */
freshData({ large: true })
test.use({ viewport: { width: 1280, height: 900 } })

// Where the figures are: totals, column headers, cards and table cells
const FIGURES =
  '.hero .big, .hero .mid, .blk .v, .blk .e, .figs .v, .ch .v, .ch .n, .card .r1, .sumbar p, .hfun .t i, table.data td'

/** Runs in the page: each figure that is wider than its box, or has a part sticking out of it. */
function overflowing(selector: string) {
  const found: string[] = []
  for (const el of document.querySelectorAll(selector)) {
    const box = el.getBoundingClientRect()
    if (box.width === 0) continue
    const pokesOut = [...el.children].some((child) => {
      const part = child.getBoundingClientRect()
      return part.right > box.right + 1 || part.left < box.left - 1
    })
    if (el.scrollWidth > el.clientWidth + 1 || pokesOut) found.push(`${el.className}: "${el.textContent?.trim()}"`)
  }
  return { sideways: document.documentElement.scrollWidth - window.innerWidth, found }
}

async function expectEverythingFits(page: Page, path: string) {
  await page.goto(path)
  await expect(page.locator('main h1')).toBeVisible()
  await page.waitForLoadState('networkidle')
  const { sideways, found } = await page.evaluate(overflowing, FIGURES)
  expect(sideways, `${path} scrolls sideways`).toBeLessThanOrEqual(0)
  expect(found, `figures running out of their box on ${path}`).toEqual([])
}

for (const mode of ['light', 'dark'] as const) {
  test(`every section fits a 1280px screen with the large data, in ${mode} mode`, async ({ page }) => {
    if (mode === 'dark') await startInDarkMode(page)
    for (const path of ['/', '/pipeline', '/organizations', '/contacts', '/deals'])
      await expectEverythingFits(page, path)
  })
}

test('long names, websites and emails wrap, so every column and button stays in view', async ({ page }) => {
  const long = 'northernhighlandsrenewableenergycooperative'
  const post = async (path: string, data: object) => {
    const response = await page.request.post(`/api${path}`, { data, headers: authHeaders() })
    expect(response.ok(), `POST ${path}`).toBe(true)
    return (await response.json()) as { id: number }
  }
  const org = await post('/organizations', {
    name: `${long} Ltd`,
    website: `https://www.${long}.co.uk`,
    industry: 'Energy',
  })
  const contact = await post('/contacts', {
    name: 'Bartholomew Wolfeschlegelsteinhausenbergerdorff',
    email: `bartholomew.wolfeschlegelsteinhausenbergerdorff@${long}.co.uk`,
    organization_id: org.id,
    status: 'lead',
  })
  await post(`/deals?today=${TODAY}`, {
    name: `${long} rollout`,
    organization_id: org.id,
    contact_id: contact.id,
    stage: 'new',
    value: 1000,
  })

  for (const [path, label] of [
    ['/organizations', 'Search organizations'],
    ['/contacts', 'Search contacts'],
    ['/deals', 'Search deals'],
  ]) {
    await page.goto(path)
    await search(page, label, long.slice(0, 20))
    const row = page.locator('tbody tr[aria-label]').first()
    await expect(row).toBeVisible()
    const fits = await page.locator('table.data').evaluate((table) => {
      const panel = table.closest('.panel')!.getBoundingClientRect()
      const remove = table.querySelector('tbody td.actions button:last-child')!.getBoundingClientRect()
      return { table: table.getBoundingClientRect().right <= panel.right + 1, button: remove.right <= panel.right + 1 }
    })
    expect(fits, `${path}: the table and its Delete button inside the panel`).toEqual({ table: true, button: true })
  }

  await page.goto('/pipeline')
  const name = page.locator('.card-name', { hasText: long.slice(0, 20) })
  await expect(name).toBeVisible()
  expect(await name.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)

  // A follow-up due today with a long address in it: its date stays in view beside it
  await post('/activities', {
    type: 'email',
    description: `Sent https://www.${long}.co.uk/proposals/renewal-pricing-and-terms.pdf`,
    contact_id: contact.id,
    follow_up_date: TODAY,
  })
  await page.goto('/')
  await page.getByRole('tab', { name: /^Today/ }).click()
  const followUp = page.getByRole('tabpanel').locator('li', { hasText: long.slice(0, 20) })
  await followUp.scrollIntoViewIfNeeded()
  const inPanel = await followUp.evaluate((li) => {
    const panel = li.closest('.panel')!.getBoundingClientRect()
    return [...li.querySelectorAll('*')].every((el) => el.getBoundingClientRect().right <= panel.right + 1)
  })
  expect(inPanel, 'the follow-up and its date inside the panel').toBe(true)
})
