// Narrow windows, wide text spacing and large text: nothing is cut off, overlaps or scrolls the page
// sideways. The Theme menu does with the last two, and goes once a theme is picked, so it is left out.
import { expect, type Page, test } from '@playwright/test'
import { accessibilityProblems, chooseTheme, moveSlider, themes } from './helpers.ts'

/** Most total scores have four decimals at the first weights. At the second, one is over 100 as well. */
const widest = [
  [52, 1],
  [0, 0],
] as const

async function weigh(page: Page, [tickets, solved]: readonly [number, number]) {
  await moveSlider(page, 'Tickets closed', tickets)
  await moveSlider(page, 'Solved first time', solved)
}

/** By how many pixels the page scrolls sideways. */
const sideways = (page: Page, menu: 'with the menu' | 'without the menu') =>
  page.evaluate((menu) => {
    const header = document.querySelector('header')
    if (header && menu === 'without the menu') header.style.display = 'none'
    const { scrollWidth, clientWidth } = document.documentElement
    if (header) header.style.display = ''
    return scrollWidth - clientWidth
  }, menu)

/** How far the table's sentences go past the box that would cut them off. Everyone must be open. */
const sentencesPast = (page: Page) =>
  page.locator('.scrolls').evaluate((box) => {
    const sentences = [...box.querySelectorAll('caption, .mark p, .working p, .working li')]
    const ends = sentences.map((el) => el.getBoundingClientRect().right)
    return Math.max(...ends) - box.getBoundingClientRect().right
  })

const openEveryone = async (page: Page) => {
  for (const name of await page.locator('.payouts tbody button').all()) await name.click()
}

/** The least that a page must bear, by WCAG 1.4.12. */
const spaceOut = (page: Page) =>
  page.evaluate(() => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(`
      * { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }
      p { margin-bottom: 2em !important; }
    `)
    document.adoptedStyleSheets = [sheet]
  })

/** Twice the text size, as a reader's own setting gives everything sized in rem. */
const enlarge = (page: Page) =>
  page.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
  })

for (const theme of themes) {
  test(`${theme}: on a phone, every amount is in view after a move`, async ({ page }) => {
    await page.goto('./')
    await chooseTheme(page, theme)
    for (const width of [320, 345, 375]) {
      await page.setViewportSize({ width, height: 640 })
      for (const weights of widest) {
        await weigh(page, weights)
        expect(await sideways(page, 'with the menu'), `${width} wide, at ${weights}`).toBe(0)
        // How far the amounts and the arrows are past the box that cuts them off. The squares after the
        // amounts are left out: at 320 pixels in Form, most moves push them out, and the sign says the same.
        const [amounts, arrows] = await page.locator('.scrolls').evaluate((box) => {
          const { left, right } = box.getBoundingClientRect()
          const text = document.createRange()
          const ends = [...box.querySelectorAll('tr > :last-child:not([colspan])')].map((cell) => {
            text.selectNodeContents(cell.firstChild as Node)
            return text.getBoundingClientRect().right
          })
          const starts = [...box.querySelectorAll('.chevron')].map(
            (arrow) => arrow.getBoundingClientRect().left,
          )
          return [Math.max(...ends) - right, left - Math.min(...starts)]
        })
        expect(arrows, `${width} wide`).toBeLessThanOrEqual(0)
        // The one limit left, where the table scrolls. Plain meets it only in Chromium on Linux, which draws
        // its text wider.
        const limited = ['form', 'plain'].includes(theme) && width === 320 && weights[0] === 0
        const past = limited ? 7 : 0
        expect(amounts, `${width} wide, at ${weights}`).toBeLessThanOrEqual(past)
      }
    }
  })

  test(`${theme}: with wide text spacing, only the table scrolls, to its end`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await page.goto('./')
    await chooseTheme(page, theme)
    await spaceOut(page)
    for (const weights of widest) {
      await weigh(page, weights)
      expect(await sideways(page, 'without the menu'), `at ${weights}`).toBe(0)
    }
    await openEveryone(page)
    expect(await sideways(page, 'without the menu'), 'with everyone open').toBe(0)
    expect(await sentencesPast(page)).toBeLessThanOrEqual(0)
    // The arrow keys scroll it from any name.
    await page.locator('.payouts tbody button').last().focus()
    const end = async () => {
      await page.keyboard.press('ArrowRight')
      const last = await page.locator('.payouts tfoot td').last().boundingBox()
      return last && Math.floor(last.x + last.width)
    }
    await expect.poll(end).toBeLessThanOrEqual(375)
    expect(await accessibilityProblems(page)).toEqual([])
  })

  test(`${theme}: with large text, no line runs into another, and the page doesn’t scroll sideways`, async ({
    page,
  }) => {
    await page.goto('./')
    await chooseTheme(page, theme)
    await enlarge(page)
    await openEveryone(page)
    // From 900 on, the table is beside the sliders, in a column much narrower than the window.
    for (const width of [375, 640, 899, 900, 1366]) {
      await page.setViewportSize({ width, height: 812 })
      for (const weights of widest) {
        await weigh(page, weights)
        expect(await sideways(page, 'without the menu'), `${width} wide, at ${weights}`).toBe(0)
        expect(await sentencesPast(page), `${width} wide, at ${weights}`).toBeLessThanOrEqual(0)
      }
      // Lines closer together than their letters are high.
      const overlaps = await page.locator('main *').evaluateAll((all) =>
        all
          .filter((el) => {
            const { fontSize, lineHeight } = getComputedStyle(el)
            return Number.parseFloat(lineHeight) < Number.parseFloat(fontSize)
          })
          .map((el) => el.outerHTML),
      )
      expect(overlaps, `${width} wide`).toEqual([])
    }
  })
}

test('the sliders stay in view only where all of them fit', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium lets a test set the reader’s text size')
  const devtools = await page.context().newCDPSession(page)
  await page.setViewportSize({ width: 1366, height: 650 })
  for (const [size, position] of [
    [16, 'sticky'],
    [24, 'sticky'],
    [32, 'static'],
  ] as const) {
    await devtools.send('Page.setFontSizes', { fontSizes: { standard: size } })
    await page.goto('./')
    for (const theme of themes) {
      await chooseTheme(page, theme)
      const panel = page.locator('.weights')
      await expect(panel, `${theme} at ${size}`).toHaveCSS('position', position)
      // They stay 16 pixels under the window's top edge.
      const height = (await panel.boundingBox())?.height ?? 0
      expect(height + 16 <= 650, `${theme} at ${size}`).toBe(position === 'sticky')
      // What the rule in src/styles.css counts on.
      expect(height, `${theme} at ${size}`).toBeLessThanOrEqual(25 * size)
    }
  }
})
