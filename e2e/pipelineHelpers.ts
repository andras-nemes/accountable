import { expect, type Page } from './fixtures'

export const column = (page: Page, stage: string) => page.locator(`section[data-stage="${stage}"]`)
export const card = (page: Page, name: string) =>
  page.locator('li.card').filter({ has: page.locator('.card-name', { hasText: new RegExp(`^${name}$`) }) })
export const cardNames = (page: Page, stage: string) =>
  column(page, stage).locator('li.card .card-name').allTextContents()

/** The element's box once it has stopped moving: cards slide when their neighbours move. */
async function settledBox(locator: ReturnType<Page['locator']>) {
  let last = await locator.boundingBox()
  for (let i = 0; i < 20; i++) {
    await locator.page().waitForTimeout(60)
    const now = await locator.boundingBox()
    if (now && last && now.x === last.x && now.y === last.y) return now
    last = now
  }
  if (!last) throw new Error('Nothing to drag')
  return last
}

/** Drags a card with the mouse in small steps, as a person would, onto a point of another element. */
export async function drag(
  page: Page,
  name: string,
  target: ReturnType<Page['locator']>,
  where: 'top' | 'middle' | 'bottom' = 'middle',
) {
  await page.waitForLoadState('networkidle') // let the board settle after the last save
  const box = await settledBox(target)
  // Pick the card up. Synthetic mouse events now and then miss the start of a drag, so check
  // that it started (the card is marked as dragging) and try again if not.
  for (let attempt = 1; ; attempt++) {
    const source = await settledBox(card(page, name).locator('.card-handle'))
    const x = source.x + source.width / 2
    const y = source.y + 16
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 8, y + 8, { steps: 4 })
    await page.mouse.move(x + 12, y + 12, { steps: 2 })
    if (await page.locator('li.card.dragging').count()) break
    await page.mouse.move(700, 20, { steps: 2 }) // let go away from the card, so it isn't a click
    await page.mouse.up()
    if (attempt === 3) throw new Error(`The drag of ${name} didn't start`)
    console.log(`Drag of ${name} didn't start, trying again`)
    await page.waitForTimeout(300)
  }
  const ty =
    where === 'top'
      ? box.y + Math.min(12, box.height / 4)
      : where === 'bottom'
        ? box.y + box.height - Math.min(12, box.height / 4)
        : box.y + box.height / 2
  const tx = box.x + box.width / 2
  await page.mouse.move(tx, ty, { steps: 25 })
  await page.waitForTimeout(100)
  await page.mouse.move(tx + 2, ty + 2, { steps: 3 })
  await page.waitForTimeout(100)
  await page.mouse.move(tx, ty, { steps: 3 })
  await page.waitForTimeout(150)
  await page.mouse.up()
}

export async function dragAndSave(
  page: Page,
  name: string,
  target: ReturnType<Page['locator']>,
  where: 'top' | 'middle' | 'bottom' = 'middle',
) {
  const saved = page.waitForResponse((r) => r.url().includes('/move') && r.request().method() === 'POST')
  await drag(page, name, target, where)
  const response = await saved
  expect(response.ok()).toBe(true)
  return response
}
