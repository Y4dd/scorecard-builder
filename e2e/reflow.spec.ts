// Narrow windows, wide text spacing and large text: nothing is cut off, overlaps or scrolls the page
// sideways.
import { expect, type Page, test } from '@playwright/test'
import { navCopy } from '../src/copy/app.ts'
import { measuresCopy } from '../src/copy/measures.ts'
import { weightsCopy } from '../src/copy/weights.ts'
import { sampleScenario } from '../src/data/sampleScenario.ts'
import { TEAM_KEY } from '../src/store/saved.ts'
import {
  accessibilityProblems,
  enlarge,
  fontsReady,
  moveSlider,
  placeScenario,
  sideways,
} from './helpers.ts'

/** Most total scores have four decimals at the first weights. At the second, one is over 100 as well. */
const widest = [
  [52, 1],
  [0, 0],
] as const

async function weigh(page: Page, [tickets, solved]: readonly [number, number]) {
  await moveSlider(page, 'Tickets closed', tickets)
  await moveSlider(page, 'Solved first time', solved)
}

/** How far the table's sentences go past the box that would cut them off. Everyone must be open. */
const sentencesPast = (page: Page) =>
  page.locator('.compare .scrolls').evaluate((box) => {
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

test('on a phone, every amount is in view after a move', async ({ page }) => {
  await page.goto('./')
  await fontsReady(page)
  for (const width of [320, 345, 375]) {
    await page.setViewportSize({ width, height: 640 })
    for (const weights of widest) {
      await weigh(page, weights)
      expect(await sideways(page), `${width} wide, at ${weights}`).toBe(0)
      // How far the amounts and the arrows are past the box that cuts them off, and the least room between
      // two figures in a row.
      const [amounts, arrows, apart] = await page.locator('.compare .scrolls').evaluate((box) => {
        const { left, right } = box.getBoundingClientRect()
        const text = document.createRange()
        const ends = [...box.querySelectorAll('tr > :last-child:not([colspan])')].map((cell) => {
          text.selectNodeContents(cell.firstChild as Node)
          return text.getBoundingClientRect().right
        })
        const starts = [...box.querySelectorAll('.chevron')].map(
          (arrow) => arrow.getBoundingClientRect().left,
        )
        const rooms = [...box.querySelectorAll('tbody tr:first-child, tfoot tr')].flatMap((row) => {
          const figures = [...row.querySelectorAll('td')].map((cell) => {
            text.selectNodeContents(cell)
            return text.getBoundingClientRect()
          })
          return figures.slice(1).map((one, i) => one.left - figures[i].right)
        })
        return [Math.max(...ends) - right, left - Math.min(...starts), Math.min(...rooms)]
      })
      expect(arrows, `${width} wide`).toBeLessThanOrEqual(0)
      expect(apart, `${width} wide, at ${weights}`).toBeGreaterThan(5)
      // The one limit left, where the table scrolls.
      const limited = width === 320 && weights[0] === 0
      const past = limited ? 7 : 0
      expect(amounts, `${width} wide, at ${weights}`).toBeLessThanOrEqual(past)
    }
  }
})

test('with wide text spacing, only the table scrolls, to its end', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await page.goto('./')
  await fontsReady(page)
  await spaceOut(page)
  for (const weights of widest) {
    await weigh(page, weights)
    expect(await sideways(page), `at ${weights}`).toBe(0)
  }
  await openEveryone(page)
  expect(await sideways(page), 'with everyone open').toBe(0)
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

test('with large text, no line runs into another, and the page doesn’t scroll sideways', async ({
  page,
}) => {
  await page.goto('./')
  await fontsReady(page)
  await enlarge(page)
  await openEveryone(page)
  // From 900 on, the table is beside the sliders, in a column much narrower than the window.
  for (const width of [375, 640, 899, 900, 1366]) {
    await page.setViewportSize({ width, height: 812 })
    for (const weights of widest) {
      await weigh(page, weights)
      expect(await sideways(page), `${width} wide, at ${weights}`).toBe(0)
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

test('with an own team and large text, what stands beside Apply fits on a phone', async ({
  page,
  baseURL,
}) => {
  await placeScenario(page, baseURL as string, TEAM_KEY, sampleScenario)
  await page.goto('./')
  await fontsReady(page)
  await enlarge(page)
  const fits = async (words: string) => {
    await expect(page.locator('.apply')).toContainText(words)
    for (const width of [320, 375, 640, 900, 1366]) {
      await page.setViewportSize({ width, height: 812 })
      expect(await sideways(page), `${width} wide: ${words}`).toBe(0)
    }
  }
  await fits(weightsCopy.applied)
  await moveSlider(page, 'Tickets closed', 50)
  await fits(weightsCopy.notApplied)
  const open = (screen: string) => page.getByRole('link', { name: screen, exact: true }).click()
  await open(navCopy.screens.measures)
  await page.getByLabel(measuresCopy.goal).first().fill('')
  await open(navCopy.screens.compare)
  await fits(weightsCopy.cantApply)
})

test('all the sliders can be in view while the page scrolls, at any text size', async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== 'chromium', 'only Chromium lets a test set the reader’s text size')
  const devtools = await page.context().newCDPSession(page)
  await page.setViewportSize({ width: 1366, height: 650 })
  for (const size of [16, 24, 32]) {
    await devtools.send('Page.setFontSizes', { fontSizes: { standard: size } })
    await page.goto('./')
    await fontsReady(page)
    const panel = page.locator('.weights')
    // Down to where the panel stops, but not to where the page's end takes it along.
    const { height } = (await panel.boundingBox()) as { height: number }
    await panel.evaluate(
      (el, by) => window.scrollBy(0, el.getBoundingClientRect().top + by),
      Math.max(0, height - 634),
    )
    await expect(panel.getByRole('button', { name: 'Reset' })).toBeVisible()
    const stopped = async () => {
      const { y = 0 } = (await panel.boundingBox()) ?? {}
      return Math.round(y)
    }
    const top = Math.round(Math.min(16, 650 - height - 16))
    await expect.poll(async () => Math.abs((await stopped()) - top), `at ${size}`).toBeLessThan(2)
    // And there it stays, with its last line in the window.
    await page.mouse.move(900, 300)
    await page.mouse.wheel(0, 40)
    await expect.poll(async () => Math.abs((await stopped()) - top), `at ${size}`).toBeLessThan(2)
    expect(top + height, `at ${size}`).toBeLessThan(650)
  }
})
