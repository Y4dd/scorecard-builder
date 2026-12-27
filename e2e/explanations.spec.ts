// The words a newcomer may not know, and what opens when they are chosen.
import { expect, type Locator, type Page, test } from '@playwright/test'
import { termCopy } from '../src/copy/terms.ts'
import { sampleScenario } from '../src/data/sampleScenario.ts'
import { TEAM_KEY } from '../src/store/saved.ts'
import { accessibilityProblems, fontsReady, placeScenario } from './helpers.ts'

const TERMS = Object.entries(termCopy)
const opened = (page: Page) => page.locator('.explanation:popover-open')
const term = (page: Page, name: string) => page.locator('.term', { hasText: name }).first()

/** The page with one person's working open, which is where the baseline is. */
async function openPage(page: Page) {
  await page.goto('./')
  await page.getByRole('button', { name: 'Mei Tan', exact: true }).click()
  await expect(page.locator('.working .term')).toHaveCount(1)
}

/** Where everything on the page is, from its top left corner. */
const places = (page: Page) =>
  page.locator('main *:not(.explanation)').evaluateAll((all) =>
    all.map((el) => {
      const { x, y, width, height } = el.getBoundingClientRect()
      return [x + scrollX, y + scrollY, width, height]
    }),
  )

test('the keyboard reaches every term, opens what it means and closes it', async ({ page }) => {
  await openPage(page)
  await expect(opened(page)).toHaveCount(0)
  await page.getByRole('heading', { level: 1 }).focus()
  const reached = new Set<string>()
  // More presses than there are controls, so it ends when a term can't be reached.
  for (let i = 0; i < 40 && reached.size < TERMS.length; i++) {
    await page.keyboard.press('Tab')
    const id = await page.evaluate(() => document.activeElement?.getAttribute('popovertarget'))
    if (!id) continue
    const text = termCopy[id.replace('about-', '') as keyof typeof termCopy]
    const focused = page.locator('.term:focus')
    expect(await focused.evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid')
    // A screen reader reads it with the word, open or not.
    await expect(focused).toHaveAccessibleDescription(text)

    await page.keyboard.press('Enter')
    await expect(opened(page)).toHaveText([text])
    await page.keyboard.press('Escape')
    await expect(opened(page)).toHaveCount(0)
    await page.keyboard.press('Space')
    await expect(opened(page)).toHaveText([text])
    await page.keyboard.press('Space')
    await expect(opened(page)).toHaveCount(0)
    reached.add(id)
  }
  expect([...reached].sort()).toEqual(TERMS.map(([id]) => `about-${id}`).sort())
})

test('by mouse, one opens at a time, and a click elsewhere closes it', async ({ page }) => {
  await openPage(page)
  await term(page, 'cap').click()
  await expect(opened(page)).toHaveText([termCopy.cap])
  await term(page, 'minimum').click()
  await expect(opened(page)).toHaveText([termCopy.minimum])
  await term(page, 'minimum').click()
  await expect(opened(page)).toHaveCount(0)
  await term(page, 'Weights').click()
  await expect(opened(page)).toHaveText([termCopy.weight])
  await page.locator('.result').click()
  await expect(opened(page)).toHaveCount(0)
})

/** The most that anything moved or grew between two of those. */
const farthest = (before: number[][], after: number[][]) =>
  Math.max(...after.flat().map((side, i) => Math.abs(side - before.flat()[i])))

for (const [width, height] of [
  [1366, 650],
  [390, 664],
  [320, 568],
]) {
  test(`at ${width} by ${height}, an explanation moves nothing and is whole, beside its word`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    await openPage(page)
    for (const button of await page.locator('.term').all()) {
      await button.focus()
      // WebKit scrolls to what is focused a moment later, and the sliders' panel moves with that.
      let before = await places(page)
      await expect
        .poll(async () => {
          const last = before
          await page.waitForTimeout(100)
          before = await places(page)
          return farthest(last, before)
        })
        .toBe(0)
      await page.keyboard.press('Enter')
      await expect(opened(page)).toBeInViewport({ ratio: 1 })
      const [word, text] = await Promise.all([box(button), box(opened(page))])
      const gap = Math.max(text.y - (word.y + word.height), word.y - (text.y + text.height))
      expect(gap, 'above or below the word').toBeGreaterThanOrEqual(0)
      expect(gap, 'close to the word').toBeLessThan(12)
      expect(text.x).toBeLessThan(word.x + word.width)
      expect(text.x + text.width).toBeGreaterThan(word.x)
      expect(farthest(before, await places(page)), 'pixels moved').toBeLessThan(0.5)
      await page.keyboard.press('Escape')
    }
  })
}

async function box(locator: Locator) {
  const found = await locator.boundingBox()
  if (!found) throw new Error('Not on the page')
  return found
}

test('on a phone, what a minimum is doesn’t cover the number, which can be on the next line', async ({
  page,
}) => {
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 664 })
    await page.goto('./')
    const word = term(page, 'minimum')
    await word.click()
    const [about, { y }] = [await box(opened(page)), await box(word)]
    expect(about.y + about.height, `${width} wide`).toBeLessThan(y)
  }
})

test('an open explanation isn’t printed, and its word looks like the others on paper', async ({
  page,
  baseURL,
}) => {
  // From a screen that edits: from the others the Summary prints, which has no words to open.
  await placeScenario(page, baseURL as string, TEAM_KEY, sampleScenario)
  await page.goto('./#plans')
  const word = page.locator('.plans .term').first()
  await word.click()
  await expect(opened(page)).toBeVisible()
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.explanation').first()).toBeHidden()
  await expect(word).toBeVisible()
  await expect(word).toHaveCSS('text-decoration-line', 'none')
  await page.goto('./#summary')
  await expect(page.locator('.sheet .term')).toHaveCount(0)
})

test('the engine finds nothing wrong with an explanation open', async ({ page }) => {
  await openPage(page)
  await fontsReady(page)
  await term(page, 'goal').click()
  const colors = () =>
    page.evaluate(() =>
      [document.body, document.querySelector('.explanation') as Element].map(
        (el) => getComputedStyle(el).backgroundColor,
      ),
    )
  const [sheet, explanation] = await colors()
  expect(explanation, 'white is only for what can be changed').toBe(sheet)
  await expect(opened(page)).toHaveCSS('border-top-width', '1px')
  expect(await accessibilityProblems(page)).toEqual([])
})

test.describe('by touch', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 664 } })
  test('a tap just beside the word opens it, and a tap elsewhere closes it', async ({ page }) => {
    await page.goto('./')
    const goal = term(page, 'goal')
    await goal.scrollIntoViewIfNeeded()
    const { x, y, width } = await box(goal)
    // Asked first, because a browser may send a tap that just misses to the nearest control.
    const under = await page.evaluate(
      ([left, top]) => document.elementFromPoint(left, top)?.textContent,
      [x + width / 2, y - 8],
    )
    expect(under).toBe('goal')
    await page.touchscreen.tap(x + width / 2, y - 8)
    await expect(opened(page)).toHaveText([termCopy.goal])
    const { x: left, y: top } = await box(page.locator('.compare .costs'))
    await page.touchscreen.tap(left + 5, top + 5)
    await expect(opened(page)).toHaveCount(0)
  })

  test('where the terms share lines, all of a word opens that word', async ({ page, baseURL }) => {
    await placeScenario(page, baseURL as string, TEAM_KEY, sampleScenario)
    for (const [screen, width] of ['compare', 'measures'].flatMap((screen) =>
      [344, 360, 375, 390, 600, 1000].map((width) => [screen, width] as const),
    )) {
      await page.goto(`./#${screen}`)
      await page.setViewportSize({ width, height: 664 })
      const words = page.locator(`.${screen} :is(.rule, .intro) .term`)
      await expect(words).toHaveCount(3)
      for (const word of await words.all()) {
        await word.scrollIntoViewIfNeeded()
        const own = await word.evaluate((el) => {
          const { left, top, width, height } = el.getBoundingClientRect()
          return [0.1, 0.5, 0.9].every((x) =>
            [0.1, 0.5, 0.9].every(
              (y) => document.elementFromPoint(left + x * width, top + y * height) === el,
            ),
          )
        })
        expect(own, `${await word.textContent()} on ${screen} at ${width}`).toBe(true)
      }
    }
  })
})
