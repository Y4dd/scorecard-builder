import { expect, test } from '@playwright/test'
import { appName } from '../src/copy/app.ts'

test('the built page opens without errors', async ({ page }) => {
  const errors: Error[] = []
  page.on('pageerror', (error) => errors.push(error))
  await page.goto('/')
  await expect(page).toHaveTitle(appName)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(appName)
  expect(errors).toEqual([])
})
