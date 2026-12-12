import { expect, reseed, TODAY, test, type Page } from './fixtures'
import { cardNames, column } from './pipelineHelpers'

type Target = ReturnType<Page['locator']>

test.beforeEach(() => reseed())

/** Presses Tab until the target has the focus, checking the focus can be seen at every step. */
async function tabTo(page: Page, target: Target, { max = 120, back }: { max?: number; back?: boolean } = {}) {
  // Go whichever way is shorter: backwards when the target comes before the focus.
  back ??= await target.evaluate((el) => {
    const active = document.activeElement
    return (
      !!active && active !== document.body && !!(el.compareDocumentPosition(active) & Node.DOCUMENT_POSITION_FOLLOWING)
    )
  })
  for (let i = 0; i <= max; i++) {
    // One trip to the page per key press: is the target focused, and can the focus be seen?
    const state = await target.evaluate(focusState).catch(() => null)
    if (!state) {
      if (i > 0) await expectVisibleFocus(page) // the target isn't on the page yet
    } else {
      if (i > 0 && state.seen !== 'nothing') expect(state.seen, 'The focus should be visible').toBe('ok')
      if (state.onTarget) return
    }
    if (i < max) await page.keyboard.press(back ? 'Shift+Tab' : 'Tab')
  }
  throw new Error('Could not reach the element with the keyboard')
}

/** Runs in the page: whether `target` has the focus, and whether the focus can be seen. */
function focusState(target: Element) {
  const el = document.activeElement as HTMLElement | null
  const onTarget = el === target
  if (!el || el === document.body) return { onTarget, seen: 'nothing' }
  const hasRing = (node: Element | null) => {
    if (!node) return false
    const s = getComputedStyle(node)
    return s.boxShadow !== 'none' || (s.outlineStyle !== 'none' && s.outlineWidth !== '0px')
  }
  // Some fields draw the ring on their box, such as the search box.
  const ring = hasRing(el) || (el.parentElement?.matches(':focus-within') && hasRing(el.parentElement))
  // Date fields put the focus on a part inside them, so they match :focus-within.
  const seen =
    (el.matches(':focus-visible') || el.matches(':focus-within')) && ring
      ? 'ok'
      : `${el.tagName}.${el.className} type=${el.getAttribute('type')} label=${el.getAttribute('aria-label')} shadow=${getComputedStyle(el).boxShadow} parent=${el.parentElement?.className}`
  return { onTarget, seen }
}

async function expectVisibleFocus(page: Page) {
  const seen = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null
    if (!el || el === document.body) return 'nothing'
    const hasRing = (node: Element | null) => {
      if (!node) return false
      const s = getComputedStyle(node)
      return s.boxShadow !== 'none' || (s.outlineStyle !== 'none' && s.outlineWidth !== '0px')
    }
    // Some fields draw the ring on their box, such as the search box.
    const ring = hasRing(el) || (el.parentElement?.matches(':focus-within') && hasRing(el.parentElement))
    // Date fields put the focus on a part inside them, so they match :focus-within.
    return (el.matches(':focus-visible') || el.matches(':focus-within')) && ring
      ? 'ok'
      : `${el.tagName}.${el.className} type=${el.getAttribute('type')} label=${el.getAttribute('aria-label')} shadow=${getComputedStyle(el).boxShadow} parent=${el.parentElement?.className}`
  })
  if (seen !== 'nothing') expect(seen, 'The focus should be visible').toBe('ok')
}

async function goToSection(page: Page, name: string) {
  const link = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name })
  await tabTo(page, link)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: new RegExp(`^${name}`) })).toBeVisible()
}

async function fillFocused(page: Page, text: string) {
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type(text)
}

test('go to each section with the keyboard', async ({ page }) => {
  await page.goto('/')
  // The app shows once the sign-in check is done.
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#main')).toBeFocused()
  for (const name of ['Organizations', 'Contacts', 'Deals', 'Pipeline', 'Dashboard']) await goToSection(page, name)
})

test('switch to dark mode and back with the keyboard, from the user menu', async ({ page }) => {
  await page.goto('/')
  const menuButton = page.getByRole('button', { name: 'Account: Priya Shah' })
  await tabTo(page, menuButton)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menu')).toBeVisible()
  await page.getByRole('menuitemradio', { name: 'Dark' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark')
  await page.keyboard.press('Escape')
  await expect(menuButton).toBeFocused()
  await page.keyboard.press(' ')
  await page.getByRole('menuitemradio', { name: 'Light' }).focus()
  await page.keyboard.press(' ')
  await expect(page.locator('html')).not.toHaveAttribute('data-mode')
})

// One test per table, so each stays well inside the time limit on a busy computer
for (const [section, add, extra, kind] of [
  ['Organizations', 'Add organization', null, 'organization'],
  ['Contacts', 'Add contact', null, 'contact'],
  ['Deals', 'Add deal', 'Value, US dollars', 'deal'],
] as const) {
  test(`add, edit and delete ${section.toLowerCase()} with the keyboard, with the focus returned`, async ({ page }) => {
    await page.goto('/')
    await goToSection(page, section)
    const addButton = page.getByRole('button', { name: add })
    await tabTo(page, addButton)
    await page.keyboard.press('Enter')
    const dialog = page.getByRole('dialog', { name: add })
    await expect(dialog.getByRole('textbox', { name: 'Name', exact: true })).toBeFocused()
    await page.keyboard.type(`Keyboard ${section}`)
    if (extra) {
      await tabTo(page, dialog.getByRole('textbox', { name: extra }))
      await page.keyboard.type('5000')
    }
    await tabTo(page, dialog.getByRole('button', { name: add }))
    await page.keyboard.press('Enter')
    await expect(dialog).toBeHidden()

    // Find it, open Edit from the row and save a change.
    const search = page.getByRole('searchbox', { name: `Search ${section.toLowerCase()}`, exact: true })
    await tabTo(page, search, { back: true })
    await page.keyboard.type(`Keyboard ${section}`)
    const row = page.getByRole('row', { name: `Keyboard ${section}` })
    await expect(row).toBeVisible()
    await expect(page.getByTestId('result-count')).toHaveText('1 result')
    const edit = page.getByRole('button', { name: `Edit Keyboard ${section}` })
    await tabTo(page, edit)
    await page.keyboard.press('Enter')
    const editDialog = page.getByRole('dialog', { name: `Edit Keyboard ${section}` })
    await expect(editDialog.getByRole('textbox', { name: 'Name', exact: true })).toBeFocused()
    await fillFocused(page, `Keyboard ${section} 2`)
    await page.keyboard.press('Enter')
    await expect(editDialog).toBeHidden()
    // The focus goes back to the Edit button, now named after the new name.
    await expect(page.getByRole('button', { name: `Edit Keyboard ${section} 2` })).toBeFocused()

    // Escape closes a dialog and gives the focus back.
    const addAgain = page.getByRole('button', { name: add })
    await tabTo(page, addAgain, { back: true })
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog', { name: add })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog', { name: add })).toBeHidden()
    await expect(addAgain).toBeFocused()

    // Delete it.
    const remove = page.getByRole('button', { name: `Delete Keyboard ${section} 2` })
    await tabTo(page, remove)
    await page.keyboard.press('Enter')
    const ask = page.getByRole('alertdialog', { name: `Delete Keyboard ${section} 2?` })
    await expect(ask.getByRole('button', { name: 'Cancel' })).toBeFocused()
    // Delete is turned on once the question says what the delete will do, as a person would wait to read
    await expect(ask.getByTestId('delete-consequence')).toBeVisible()
    await page.keyboard.press('Tab')
    await expect(ask.getByRole('button', { name: `Delete ${kind}` })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByTestId('result-count')).toHaveText('0 results')
  })
}

test('open a record from its row with Enter, log an activity and mark a follow-up done', async ({ page }) => {
  await page.goto('/contacts')
  const row = page.getByRole('row', { name: 'Amara Obi' })
  await tabTo(page, row)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Amara Obi')

  const log = page.getByRole('button', { name: 'Log activity' })
  await tabTo(page, log)
  await page.keyboard.press('Enter')
  const form = page.getByRole('dialog', { name: /Log activity/ })
  await tabTo(page, form.getByRole('textbox', { name: 'Description' }))
  await page.keyboard.type('Called to book the survey')
  await tabTo(page, form.getByLabel('Follow-up date'))
  const [y, m, d] = TODAY.split('-')
  await page.keyboard.type(`${m}${d}${y}`) // Chrome's date field, en-US order
  await tabTo(page, form.getByRole('button', { name: 'Log activity' }))
  await page.keyboard.press('Enter')
  await expect(form).toBeHidden()
  await expect(log).toBeFocused()

  const entry = page.getByRole('list', { name: 'Timeline, newest first' }).getByRole('listitem').first()
  await expect(entry).toContainText('Called to book the survey')
  const box = entry.getByRole('checkbox', { name: /Mark as done/ })
  await tabTo(page, box)
  await page.keyboard.press('Space')
  await expect(entry.getByRole('checkbox', { name: /^Done/ })).toBeChecked()
})

test('move a deal to another stage with the Move to stage menu', async ({ page }) => {
  await page.goto('/pipeline')
  const menuButton = page.getByRole('button', { name: 'Move to stage: Pilot licence' })
  await tabTo(page, menuButton)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('menu')).toBeVisible()
  await expect(page.getByRole('menuitemradio', { name: /New/ })).toHaveAttribute('aria-checked', 'true')
  await page.keyboard.press('ArrowDown') // Qualified
  await page.keyboard.press('ArrowDown') // Proposal
  await page.keyboard.press('Enter')
  await expect.poll(() => cardNames(page, 'proposal')).toContain('Pilot licence')
  expect((await cardNames(page, 'proposal'))[0]).toBe('Pilot licence') // no drop point: the top

  // The menu key on a focused card opens the same menu.
  const handle = column(page, 'proposal').locator('.card-handle').first()
  await tabTo(page, handle, { back: true })
  await page.keyboard.press('ContextMenu')
  await expect(page.getByRole('menu')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toBeHidden()
})

test("move a deal with the drag library's keyboard moves", async ({ page }) => {
  await page.goto('/pipeline')
  const handle = column(page, 'new').locator('.card-handle').first()
  await expect(handle).toBeVisible() // the board shows once the sign-in check is done
  const name = (await cardNames(page, 'new'))[0]
  await tabTo(page, handle)
  const saved = page.waitForResponse((r) => r.url().includes('/move'))
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowRight')
  await page.waitForTimeout(250)
  await page.keyboard.press('Space')
  expect((await saved).ok()).toBe(true)
  await expect.poll(() => cardNames(page, 'qualified')).toContain(name)

  // Within a column: down one place.
  const top = (await cardNames(page, 'negotiation'))[0]
  await tabTo(page, column(page, 'negotiation').locator('.card-handle').first())
  const again = page.waitForResponse((r) => r.url().includes('/move'))
  await page.keyboard.press('Space')
  await page.keyboard.press('ArrowDown')
  await page.waitForTimeout(250)
  await page.keyboard.press('Space')
  await again
  await expect.poll(async () => (await cardNames(page, 'negotiation'))[1]).toBe(top)

  // Enter on a card opens the deal.
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/deals\/\d+$/)
})

test('add a deal in a column with the keyboard', async ({ page }) => {
  await page.goto('/pipeline')
  const add = page.getByRole('button', { name: 'Add deal in Qualified' })
  await tabTo(page, add)
  await page.keyboard.press('Enter')
  const form = page.getByRole('form', { name: 'New deal in Qualified' })
  await expect(form.getByRole('textbox', { name: 'Name', exact: true })).toBeFocused()
  await page.keyboard.type('Keyboard quick deal')
  await page.keyboard.press('Tab')
  await page.keyboard.type('7500')
  await page.keyboard.press('Enter')
  await expect(form).toBeHidden()
  await expect(add).toBeFocused()
  expect((await cardNames(page, 'qualified'))[0]).toBe('Keyboard quick deal')

  // Escape closes it without adding.
  await page.keyboard.press('Enter')
  await expect(page.getByRole('form', { name: 'New deal in Qualified' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('form', { name: 'New deal in Qualified' })).toBeHidden()
  await expect(add).toBeFocused()
})
