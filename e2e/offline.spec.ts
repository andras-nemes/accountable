import { expect, freshData, test } from './fixtures'

freshData()

test('every screen loads with the brand fonts when nothing outside this computer can be reached', async ({ page }) => {
  const outside: string[] = []
  await page.route('**/*', (route) => {
    const host = new URL(route.request().url()).hostname
    if (host === '127.0.0.1' || host === 'localhost') return route.continue()
    outside.push(route.request().url())
    return route.abort('internetdisconnected')
  })

  for (const [path, ready] of [
    ['/', 'headline-open-value'],
    ['/organizations', 'result-count'],
    ['/contacts', 'result-count'],
    ['/deals', 'result-count'],
  ] as const) {
    await page.goto(path)
    await expect(page.getByTestId(ready)).toBeVisible()
  }
  await page.goto('/pipeline')
  await expect(page.locator('li.card').first()).toBeVisible()
  await page.locator('li.card').first().locator('.card-handle').click()
  await expect(page.getByRole('heading', { name: 'Details' })).toBeVisible()

  const fonts = await page.evaluate(async () => {
    await document.fonts.ready
    const loaded = [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family.replace(/"/g, '')} ${f.weight}`)
    return {
      loaded,
      sans: document.fonts.check('600 16px "Instrument Sans"'),
      mono: document.fonts.check('600 16px "JetBrains Mono"'),
      heading: getComputedStyle(document.querySelector('h1')!).fontFamily,
      money: getComputedStyle(document.querySelector('.num, .mono')!).fontFamily,
    }
  })
  expect(outside, 'Nothing should be fetched from outside this computer').toEqual([])
  expect(fonts.loaded.some((f) => f.startsWith('Instrument Sans'))).toBe(true)
  expect(fonts.loaded.some((f) => f.startsWith('JetBrains Mono'))).toBe(true)
  expect(fonts.sans && fonts.mono).toBe(true)
  expect(fonts.heading).toContain('Instrument Sans')
  expect(fonts.money).toContain('JetBrains Mono')
})
