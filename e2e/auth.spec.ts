import { expect, test } from './fixtures'

test.use({ signedInAs: null })

test('signed out, every section shows the sign-in screen at its own address', async ({ page }) => {
  for (const path of ['/', '/organizations', '/contacts', '/deals', '/pipeline', '/deals/3']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { name: 'Accountable' })).toBeVisible()
    await expect(page.getByText('Local sign-in for development. No password needed.')).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Main' })).toHaveCount(0)
    await expect(page).toHaveURL(new RegExp(`${path.replace(/\//g, '\\/')}$`))
    await expect(page).toHaveTitle('Sign in · Accountable')
  }
})

test('signing in goes to the page that was asked for', async ({ page }) => {
  await page.goto('/deals')
  await page.getByRole('button', { name: /Tom Ellis/ }).click()
  await expect(page.getByRole('heading', { name: /^Deals/ })).toBeVisible()
  await expect(page).toHaveURL(/\/deals$/)
  // The session is kept: a reload stays signed in.
  await page.reload()
  await expect(page.getByRole('heading', { name: /^Deals/ })).toBeVisible()
})

test('signed out, the API refuses and the page shows no data', async ({ page }) => {
  const response = await page.request.get('/api/organizations')
  expect(response.status()).toBe(401)
  expect((await response.json()).message).toBe('Sign in to continue')
  await page.goto('/organizations')
  await expect(page.getByText('Kestrel Logistics')).toHaveCount(0)
})

test('signing out from the menu shows the sign-in screen, and going back shows no data', async ({ page }) => {
  await page.goto('/organizations')
  await page.getByRole('button', { name: /Priya Shah/ }).click()
  await expect(page.getByRole('heading', { name: /^Organizations/ })).toBeVisible()
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Deals' }).click()
  await expect(page.getByRole('heading', { name: /^Deals/ })).toBeVisible()
  await page.getByRole('button', { name: 'Account: Priya Shah' }).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await expect(page.getByText('Sign in as')).toBeVisible()
  await page.goBack()
  await expect(page.getByText('Sign in as')).toBeVisible()
  await expect(page.getByText('Kestrel Logistics')).toHaveCount(0)
})

test('signing out also removes the signed-in view from an already open tab', async ({ page, context }) => {
  await page.goto('/organizations')
  await page.getByRole('button', { name: /Priya Shah/ }).click()
  await expect(page.getByRole('heading', { name: /^Organizations/ })).toBeVisible()

  const other = await context.newPage()
  await other.goto('/organizations')
  await expect(other.getByRole('heading', { name: /^Organizations/ })).toBeVisible()

  await page.getByRole('button', { name: 'Account: Priya Shah' }).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await expect(other.getByText('Sign in as')).toBeVisible()
  await expect(other.getByRole('heading', { name: /^Organizations/ })).toHaveCount(0)
})
