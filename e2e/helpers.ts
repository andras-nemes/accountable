import { expect, type Page } from './fixtures'

export async function openSection(page: Page, name: string) {
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name }).click()
  await expect(page.getByRole('heading', { level: 1, name: new RegExp(`^${name}`) })).toBeVisible()
}

export function table(page: Page, name: string) {
  return page.getByRole('table', { name })
}

/** Types in a table's search box and waits for the results to settle. */
export async function search(page: Page, label: string, text: string) {
  // The table searches after a short pause. Wait for that search's answer rather than a fixed
  // time; if the text didn't change there's no new search, so give up waiting after 2 seconds.
  const q = text.trim()
  const answered = page
    .waitForResponse(
      (r) => {
        const url = new URL(r.url())
        return /^\/api\/(organizations|contacts|deals)$/.test(url.pathname) && (url.searchParams.get('q') ?? '') === q
      },
      { timeout: 2_000 },
    )
    .catch(() => null)
  await page.getByRole('searchbox', { name: label, exact: true }).fill(text)
  await answered
  await expect(page.locator('table[aria-busy="true"]')).toHaveCount(0)
}

export async function rowNames(page: Page, tableName: string): Promise<string[]> {
  return table(page, tableName)
    .locator('tbody tr')
    .evaluateAll((rows) => rows.map((r) => r.getAttribute('aria-label') ?? ''))
}

export function dialog(page: Page, name: string | RegExp) {
  return page.getByRole('dialog', { name })
}

export function field(scope: ReturnType<Page['getByRole']>, name: string) {
  return scope.getByLabel(name, { exact: true })
}

/** Opens every page in dark mode, as if it had been chosen before: it's stored before any page script runs. */
export async function startInDarkMode(page: Page) {
  await page.addInitScript(() => localStorage.setItem('accountable.mode', 'dark'))
}
