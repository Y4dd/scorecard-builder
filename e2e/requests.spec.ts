// Also the check of the live address after a release (PowerShell):
// $env:LIVE_URL='https://y4dd.github.io/scorecard-builder/'; npx playwright test e2e/requests.spec.ts
import { expect, test } from '@playwright/test'
import { teamCopy } from '../src/copy/team.ts'
import { fontsReady } from './helpers.ts'

test('every file loads, and nothing is asked of another address', async ({ page, baseURL }) => {
  const asked: string[] = []
  const problems: string[] = []
  page.on('request', (request) => asked.push(request.url()))
  page.on('requestfailed', (request) => problems.push(`failed: ${request.url()}`))
  page.on('response', (response) => {
    // 304: Firefox asks for the icon itself, so the test's own load finds it unchanged.
    if (!response.ok() && response.status() !== 304)
      problems.push(`${response.status()}: ${response.url()}`)
  })
  page.on('pageerror', (error) => problems.push(error.message))
  // Also catches anything the page's own policy blocks.
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text())
  })

  await page.goto('./')
  await expect(page.getByRole('table').first()).toBeVisible()
  for (const slider of await page.getByRole('slider').all()) await slider.press('ArrowRight')
  await fontsReady(page)
  // The browsers under test don't all ask for the icon by themselves, so load it as the page would,
  // under the same policy.
  await page.locator('link[rel="icon"]').evaluate(async (link: HTMLLinkElement) => {
    const icon = new Image()
    icon.src = link.href
    await icon.decode()
  })
  await page.locator('.term').first().click()
  await page.emulateMedia({ media: 'print' })
  await page.emulateMedia({ media: 'screen' })
  await page.goto('./#sources')
  await expect(page.locator('main.sources')).toBeVisible()
  // An own team: made, renamed and saved, on every screen.
  await page.goto('./#sample')
  await page.getByRole('button', { name: teamCopy.makeMine }).click()
  await page.getByLabel(teamCopy.name).fill('North desk')
  for (const screen of await page.getByRole('navigation').getByRole('link').all()) {
    await screen.click()
  }
  await page.waitForLoadState('networkidle')

  // The whole sub-path, not only the origin: the account's other Pages sites share the origin.
  expect(asked.filter((url) => !url.startsWith(baseURL as string))).toEqual([])
  expect(asked.length, 'the page, script, styles, font and icon').toBeGreaterThanOrEqual(5)
  expect(asked.filter((url) => url.endsWith('.woff2')).length, 'one font').toBe(1)
  expect(asked).toContain(`${baseURL}favicon.svg`)
  expect(problems).toEqual([])

  // Proof that a missing file would have shown up above.
  expect((await page.request.get('./assets/missing.js')).status()).toBe(404)
})
