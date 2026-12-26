// Also the check of the live address after a release (PowerShell):
// $env:LIVE_URL='https://y4dd.github.io/scorecard-builder/'; npx playwright test e2e/requests.spec.ts
import { expect, test } from '@playwright/test'
import { chooseTheme, themes } from './helpers.ts'

test('every file loads, and nothing is asked of another address', async ({ page, baseURL }) => {
  const asked: string[] = []
  const problems: string[] = []
  page.on('request', (request) => asked.push(request.url()))
  page.on('requestfailed', (request) => problems.push(`failed: ${request.url()}`))
  page.on('response', (response) => {
    if (!response.ok()) problems.push(`${response.status()}: ${response.url()}`)
  })
  page.on('pageerror', (error) => problems.push(error.message))
  // Also catches anything the page's own policy blocks.
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text())
  })

  await page.goto('./')
  await expect(page.getByRole('table').first()).toBeVisible()
  for (const slider of await page.getByRole('slider').all()) await slider.press('ArrowRight')
  for (const theme of themes) await chooseTheme(page, theme)
  await page.locator('.term').first().click()
  await page.emulateMedia({ media: 'print' })
  await page.emulateMedia({ media: 'screen' })
  await page.goto('./#sources')
  await expect(page.locator('main.sources')).toBeVisible()
  await page.waitForLoadState('networkidle')

  // The whole sub-path, not only the origin: the account's other Pages sites share the origin.
  expect(asked.filter((url) => !url.startsWith(baseURL as string))).toEqual([])
  expect(asked.length, 'the page, its script and its styles').toBeGreaterThanOrEqual(3)
  expect(asked.filter((url) => url.endsWith('.woff2')).length, 'a font per theme').toBe(
    themes.length,
  )
  expect(problems).toEqual([])

  // Proof that a missing file would have shown up above.
  expect((await page.request.get('./assets/missing.js')).status()).toBe(404)
})
