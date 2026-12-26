import { expect, test } from '@playwright/test'
import { accessibilityProblems, chooseTheme, themes } from './helpers.ts'

for (const theme of themes) {
  for (const width of [1280, 375]) {
    test(`${theme}: the engine finds nothing wrong at ${width} pixels wide`, async ({ page }) => {
      await page.setViewportSize({ width, height: 812 })
      await page.goto('./')
      await chooseTheme(page, theme)
      expect(await accessibilityProblems(page)).toEqual([])
    })
  }
}

test('an unlabelled control, pale text and colors the engine can’t read are all reported', async ({
  page,
}) => {
  await page.goto('./')
  await page.evaluate(() => {
    const pale = document.createElement('p')
    pale.textContent = 'Pale'
    pale.style.color = '#bbb'
    const onGradient = pale.cloneNode(true) as HTMLElement
    onGradient.style.background = 'linear-gradient(#fff, #ddd)'
    const unreadable = pale.cloneNode(true) as HTMLElement
    unreadable.style.color = 'oklch(0.8 0 0)'
    const unreadableBackground = pale.cloneNode(true) as HTMLElement
    unreadableBackground.style.color = '#191919'
    unreadableBackground.style.background = 'oklch(0.2 0 0)'
    const input = document.createElement('input')
    document
      .querySelector('main')
      ?.append(input, pale, onGradient, unreadable, unreadableBackground)
  })
  const rules = (await accessibilityProblems(page)).map((problem) => problem.split(':')[0])
  expect(rules.sort()).toEqual([
    'contrast not checked',
    'contrast not checked',
    'input_label_exists',
    'text_contrast_sufficient',
    'text_contrast_sufficient',
  ])
})
