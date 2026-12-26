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

test('in high contrast, every slider still shows its track', async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'Playwright’s WebKit applies the rules but forces no colors')
  // Pictures are read on a page of their own, because the app's policy may not let them in.
  const reader = await context.newPage()
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ forcedColors: 'active', colorScheme })
    await page.goto('./')
    for (const slider of await page.getByRole('slider').all()) {
      const picture = (await slider.screenshot()).toString('base64')
      // From top to bottom, well to the right of the handle: how far the colors are apart, 0 to 255.
      const spread = await reader.evaluate(async (picture) => {
        const bytes = Uint8Array.from(atob(picture), (char) => char.charCodeAt(0))
        const image = await createImageBitmap(new Blob([bytes]))
        const { width, height } = image
        const canvas = Object.assign(document.createElement('canvas'), {
          width,
          height,
        }).getContext('2d')
        if (!canvas) throw new Error('This browser can’t read a picture')
        canvas.drawImage(image, 0, 0)
        const x = Math.round(width * 0.8)
        const { data } = canvas.getImageData(x, 0, 1, height)
        const greens = data.filter((_, i) => i % 4 === 1)
        return Math.max(...greens) - Math.min(...greens)
      }, picture)
      expect(spread, colorScheme).toBeGreaterThan(100)
    }
  }
})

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
