import { expect, reseed, test, type Page } from './fixtures'
import { openSection, startInDarkMode } from './helpers'

/**
 * Light and dark mode: the rail's toggle, remembering the choice, no flash of light mode, and
 * everything following the mode. Saves the dashboard and the pipeline in both modes to
 * docs/changes/dark-mode/ for the product owner.
 */
// One test moves a deal, so each starts from the sample data and the screenshots stay the same
test.beforeEach(() => reseed())

const LIGHT_PAGE = 'rgb(240, 244, 245)'
const DARK_PAGE = 'rgb(4, 35, 46)'
const BLACK = 'rgb(0, 0, 0)'
const SEA_MIST = 'rgb(205, 216, 219)'
const SECTIONS = ['Organizations', 'Contacts', 'Deals', 'Pipeline', 'Dashboard']

const toggle = (page: Page, name: 'Dark mode' | 'Light mode') => page.getByRole('button', { name, exact: true })
const background = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((el) => getComputedStyle(el).backgroundColor)

async function expectMode(page: Page, mode: 'light' | 'dark') {
  await expect(page.locator('main h1')).toBeVisible()
  if (mode === 'dark') {
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark')
    await expect(toggle(page, 'Light mode')).toBeVisible()
    expect(await background(page, 'body')).toBe(DARK_PAGE)
    expect(await background(page, '.rail-cell')).toBe(BLACK)
  } else {
    await expect(page.locator('html')).not.toHaveAttribute('data-mode')
    await expect(toggle(page, 'Dark mode')).toBeVisible()
    expect(await background(page, 'body')).toBe(LIGHT_PAGE)
  }
}

async function snap(page: Page, name: string) {
  await page.waitForLoadState('networkidle')
  await page.mouse.move(0, 0) // off the toggle just clicked, so it isn't shown hovered
  await page.waitForTimeout(250) // let the charts finish drawing
  await page.screenshot({ path: `docs/changes/dark-mode/${name}.png`, fullPage: true })
}

test('a new browser starts in light mode', async ({ page }) => {
  await page.goto('/')
  await expectMode(page, 'light')
})

test('the toggle switches every section to dark mode, from the same place in the rail', async ({ page }) => {
  await page.goto('/')
  await toggle(page, 'Dark mode').click()
  const place = await toggle(page, 'Light mode').boundingBox()
  for (const name of SECTIONS) {
    await openSection(page, name)
    await expectMode(page, 'dark')
    expect(await background(page, '.panel, .col .card')).toBe(BLACK)
    expect(await toggle(page, 'Light mode').boundingBox()).toEqual(place)
  }
})

test('the choice is remembered after a reload and in another section, both ways', async ({ page }) => {
  await page.goto('/')
  await toggle(page, 'Dark mode').click()
  await page.reload()
  await expectMode(page, 'dark')
  await page.goto('/pipeline')
  await expectMode(page, 'dark')

  await toggle(page, 'Light mode').click()
  await expectMode(page, 'light')
  await page.reload()
  await expectMode(page, 'light')
})

test.describe('before the app runs', () => {
  // The app's script is blocked on purpose, so the browser reports it couldn't load it
  test.use({ allowedConsoleErrors: [/Failed to load resource/] })

  test('a stored dark mode is already applied, so it never flashes light first', async ({ page }) => {
    await startInDarkMode(page)
    await page.route('**/assets/*.js', (route) => route.abort())
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark')
    expect(await background(page, 'body')).toBe(DARK_PAGE)
    await expect(page.locator('main')).toHaveCount(0) // the app itself never started
  })
})

test('the charts follow the mode', async ({ page }) => {
  await startInDarkMode(page)
  await page.goto('/')
  const line = page.getByTestId('revenue-chart').locator('.recharts-line-curve').first()
  await expect(line).toBeVisible()
  expect(await line.evaluate((el) => getComputedStyle(el).stroke)).toBe(SEA_MIST)
  const tick = page.getByTestId('won-chart').locator('.recharts-cartesian-axis-tick-value').first()
  expect(await tick.evaluate((el) => getComputedStyle(el).fill)).toBe('rgb(143, 165, 172)')
})

test('dialogs, menus and messages follow the mode', async ({ page }) => {
  await startInDarkMode(page)
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'Add organization' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  expect(await background(page, '.dialog')).toBe(BLACK)
  expect(await background(page, '.dialog-overlay')).toBe('rgba(0, 0, 0, 0.6)')
  await page.keyboard.press('Escape')

  await page.goto('/pipeline')
  await page.getByRole('button', { name: /^Move to stage: / }).first().click()
  await expect(page.getByRole('menu')).toBeVisible()
  expect(await background(page, '.menu')).toBe(BLACK)
  await page.keyboard.press('Escape')

  await page.goto('/deals')
  await page.locator('tbody tr[aria-label]').first().click()
  await page.getByRole('button', { name: /^Move to stage/ }).click()
  await page.getByRole('menuitemradio').filter({ hasText: 'Lost' }).click()
  await expect(page.locator('.toast')).toContainText('Moved to Lost')
  expect(await background(page, '.toast')).toBe(SEA_MIST)
})

test('screenshots of the dashboard and the pipeline in both modes', async ({ page }) => {
  for (const mode of ['light', 'dark'] as const) {
    await page.goto('/')
    if (mode === 'dark') await toggle(page, 'Dark mode').click()
    await expectMode(page, mode)
    await expect(page.getByTestId('revenue-chart')).toBeVisible()
    await snap(page, `dashboard-${mode}`)
    await openSection(page, 'Pipeline')
    await expect(page.locator('.card').first()).toBeVisible()
    await snap(page, `pipeline-${mode}`)
  }
})
