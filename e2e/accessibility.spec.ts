import AxeBuilder from '@axe-core/playwright'
import { expect, freshData, test, type Page } from './fixtures'
import { startInDarkMode } from './helpers'

freshData()

async function checkAxe(page: Page, what: string) {
  await page.waitForLoadState('networkidle')
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  const problems = results.violations.map(
    (v) =>
      `${v.id} (${v.impact}): ${v.help}\n  ${v.nodes
        .slice(0, 3)
        .map((n) => n.target.join(' '))
        .join('\n  ')}`,
  )
  expect(problems, `axe found problems on ${what}`).toEqual([])
}

const screens: [string, string][] = [
  ['the dashboard', '/'],
  ['organizations', '/organizations'],
  ['contacts', '/contacts'],
  ['deals', '/deals'],
  ['the pipeline', '/pipeline'],
]

// Every check, in light mode and again in dark mode
for (const mode of ['light', 'dark'] as const) {
  test.describe(`in ${mode} mode`, () => {
    if (mode === 'dark') test.beforeEach(({ page }) => startInDarkMode(page))

    for (const [name, path] of screens) {
      test(`no WCAG 2.1 AA problems on ${name}`, async ({ page }) => {
        await page.goto(path)
        await expect(page.locator('main h1')).toBeVisible()
        if (mode === 'dark') await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark')
        await checkAxe(page, `${name} in ${mode} mode`)
      })
    }

    test('no problems on the record pages', async ({ page }) => {
      for (const section of ['organizations', 'contacts', 'deals']) {
        await page.goto(`/${section}`)
        await page.locator('tbody tr[aria-label]').first().click() // a record's row, not the loading row
        await expect(page).toHaveURL(new RegExp(`/${section}/[0-9]+$`))
        await expect(page.getByRole('heading', { name: 'Details' })).toBeVisible()
        await checkAxe(page, `a ${section} page in ${mode} mode`)
      }
    })

    test('no problems in open dialogs, with their errors showing', async ({ page }) => {
      for (const [section, button, dialog] of [
        ['organizations', 'Add organization', 'Add organization'],
        ['contacts', 'Add contact', 'Add contact'],
        ['deals', 'Add deal', 'Add deal'],
      ]) {
        await page.goto(`/${section}`)
        await page.getByRole('button', { name: button }).click()
        const form = page.getByRole('dialog', { name: dialog })
        await form.getByRole('button', { name: button }).click()
        await expect(form.getByText('Enter a name')).toBeVisible()
        await checkAxe(page, `the ${dialog} dialog in ${mode} mode`)
        await page.keyboard.press('Escape')
      }
      await page.goto('/')
      await page.getByRole('button', { name: 'Log activity' }).click()
      await checkAxe(page, `the Log activity dialog in ${mode} mode`)
      await page.keyboard.press('Escape')

      await page.goto('/organizations')
      await page
        .locator('tbody tr')
        .first()
        .getByRole('button', { name: /^Delete/ })
        .click()
      await expect(page.getByRole('alertdialog')).toContainText('will be kept')
      await checkAxe(page, `the delete question in ${mode} mode`)
    })

    test('no problems with the header search open', async ({ page }) => {
      await page.goto('/')
      await page.getByRole('searchbox', { name: 'Search organizations, contacts and deals' }).fill('kestrel')
      await expect(page.getByRole('region', { name: 'Search results' }).getByRole('link').first()).toBeVisible()
      await checkAxe(page, `the header search in ${mode} mode`)
    })

    test('no problems with the user menu open', async ({ page }) => {
      for (const path of ['/', '/deals']) {
        await page.goto(path)
        await page.getByRole('button', { name: 'Account: Priya Shah' }).click()
        await expect(page.getByRole('menuitemradio', { name: 'System' })).toBeVisible()
        await checkAxe(page, `the user menu on ${path} in ${mode} mode`)
        await page.keyboard.press('Escape')
      }
    })

    test.describe('signed out', () => {
      test.use({ signedInAs: null })

      test('no problems on the sign-in screen', async ({ page }) => {
        await page.goto('/')
        await expect(page.getByRole('heading', { name: 'Accountable' })).toBeVisible()
        await checkAxe(page, `the local sign-in screen in ${mode} mode`)
      })
    })

    test('no problems in the move menu and the quick add form', async ({ page }) => {
      await page.goto('/pipeline')
      await page
        .getByRole('button', { name: /^Move to stage: / })
        .first()
        .click()
      await expect(page.getByRole('menu')).toBeVisible()
      await checkAxe(page, `the move menu in ${mode} mode`)
      await page.keyboard.press('Escape')
      await page.getByRole('button', { name: 'Add deal in Proposal' }).click()
      await page
        .getByRole('form', { name: 'New deal in Proposal' })
        .getByRole('button', { name: 'Add', exact: true })
        .click()
      await checkAxe(page, `the quick add form in ${mode} mode`)
    })
  })
}
