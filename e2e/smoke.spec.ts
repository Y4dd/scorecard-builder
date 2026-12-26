import { expect, test } from '@playwright/test'
import { appName, pageCopy } from '../src/copy/app.ts'

test('the built page opens without errors', async ({ page }) => {
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))
  await page.goto('/')
  await expect(page).toHaveTitle(appName)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(appName)
  expect(errors).toEqual([])
})

test('a search engine or a shared link finds a description', async ({ request }) => {
  // Read from the file as it is served, because these don't always run the page's code.
  const html = await (await request.get('./')).text()
  expect(html).toContain(`<meta name="description" content="${pageCopy.description}">`)
})

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('the page says what it needs', async ({ page }) => {
    await page.goto('./')
    const main = page.locator('main')
    await expect(main).toBeVisible()
    await expect(main).toHaveText(pageCopy.noScript)
  })
})
