// The working behind each of the sample's payouts, redone by hand (byHand.ts).
import { expect, type Page, test } from '@playwright/test'
import { compareCopy } from '../src/copy/compare.ts'
import { workingCopy } from '../src/copy/working.ts'
import { sampleScenario } from '../src/data/sampleScenario.ts'
import { openEveryone as openAll, redoByHand as redoPayouts } from './byHand.ts'
import { accessibilityProblems, fontsReady, moveSlider, readPayouts } from './helpers.ts'

const people = sampleScenario.performers.map(({ name }) => name)
const LOSE = ['Dana Reyes', 'Jordan Blake', 'Mei Tan', 'Noor Hassan', 'Tom Walsh']

const person = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

const openEveryone = (page: Page) => openAll(page, people.length)
const redoByHand = (page: Page) => redoPayouts(page, people)

// The second set leaves weights on tenths, and most totals with four decimals.
const MOVES: [measure: string, percent: number][][] = [
  [],
  [
    ['Tickets closed', 52],
    ['Solved first time', 1],
  ],
  [['Tickets closed', 45]],
  [
    ['Customer rating', 7],
    ['Tickets closed', 13],
  ],
  [['Solved first time', 100]],
]
for (const moves of MOVES) {
  const after = moves.map((move) => move.join(' ')).join(', then ') || 'the start'
  test(`${after}: all ten payouts follow by hand from the figures shown`, async ({ page }) => {
    await page.goto('./')
    await openEveryone(page)
    for (const [measure, percent] of moves) await moveSlider(page, measure, percent)
    // Whoever is open stays open while the list is sorted again.
    await expect(page.locator('.held')).toHaveCount(0)
    await redoByHand(page)
    for (const working of await page.locator('.working').all()) {
      await expect(working).toContainText(workingCopy.rounding)
    }
  })
}

test('while a slider is held, and once it is let go, all ten still follow by hand', async ({
  page,
}) => {
  await page.goto('./')
  await openEveryone(page)
  const slider = page.getByRole('slider', { name: 'Tickets closed', exact: true })
  await slider.scrollIntoViewIfNeeded()
  const box = await slider.boundingBox()
  if (!box) throw new Error('The slider is not on the page')
  const { x, y, width, height } = box
  const shown = page.locator('.weight span').first()
  await page.mouse.move(x + width / 2, y + height / 2)
  await page.mouse.down()
  let last = await shown.textContent()
  for (const share of [0.63, 0.98, 0.29]) {
    await page.mouse.move(x + width * share, y + height / 2, { steps: 4 })
    await expect(shown).not.toHaveText(last ?? '')
    last = await shown.textContent()
    await expect(page.locator('.held')).toHaveCount(1)
    await redoByHand(page)
  }
  await page.mouse.up()
  await expect(page.locator('.held')).toHaveCount(0)
  await expect(shown).toHaveText(last ?? '')
  await redoByHand(page)
})

test('after moves by keyboard, before and after the keys rest, all ten follow by hand', async ({
  page,
}) => {
  await page.clock.install()
  await page.goto('./')
  await openEveryone(page)
  // From here on, time passes only when told to, so the list stays held while it is read.
  await page.clock.pauseAt(Date.now() + 60_000)
  const weights = page.locator('.weight span')
  for (const [measure, key, times, after] of [
    ['Tickets closed', 'ArrowRight', 7, ['47%', '26.5%', '26.5%']],
    ['Customer rating', 'ArrowLeft', 3, ['48.6%', '27.4%', '24%']],
  ] as const) {
    const slider = page.getByRole('slider', { name: measure, exact: true })
    for (let i = 0; i < times; i++) await slider.press(key)
    await expect(weights).toHaveText([...after])
    await expect(page.locator('.held')).toHaveCount(1)
    await redoByHand(page)
    await page.clock.runFor(1000)
    await expect(page.locator('.held')).toHaveCount(0)
    await redoByHand(page)
  }
})

test('everyone who loses has a reason, and nobody else', async ({ page }) => {
  await page.goto('./')
  await openEveryone(page)
  const reasons = page.locator('.payouts tbody', { has: page.locator('.reason') })
  expect((await reasons.locator('th').allTextContents()).sort()).toEqual(LOSE)
  // Below its minimum by a little: the mark has the distance, and the reason has the rule.
  await moveSlider(page, 'Tickets closed', 45)
  await expect(page.locator('.payouts tbody', { hasText: 'Jordan Blake' })).toContainText(
    /total score of 47\.25 is 2\.75 below.*\$0\.00 on a total score of 47\.25, because the minimum is 50/s,
  )
})

test('someone opened stays open when the list is sorted again, and nobody else opens', async ({
  page,
}) => {
  await page.goto('./')
  await expect(page.locator('.working')).toHaveCount(0)
  await person(page, 'Tom Walsh').click()
  const open = page.locator('.payouts tbody th').getByRole('button', { expanded: true })
  const row = async () => (await readPayouts(page)).findIndex(([name]) => name === 'Tom Walsh')
  expect(await row()).toBe(8)
  await moveSlider(page, 'Tickets closed', 50)
  await expect.poll(row).toBe(7)
  await expect(open).toHaveText(['Tom Walsh'])
  const working = page.locator('.working')
  await expect(working).toHaveCount(1)
  await expect(working).toContainText('= 66.6667')
  expect(await person(page, 'Tom Walsh').getAttribute('aria-controls')).toBe(
    await working.getAttribute('id'),
  )
})

// Who is open, how far the page is scrolled, and whether it can go with them. The sliders hold their place in
// the window from about 290 pixels on, and in one column never.
for (const [where, width, height, name, scrolled, follows] of [
  ['beside the list', 1366, 650, 'Jordan Blake', 1000, true],
  ['where the sliders begin to hold', 1366, 1000, 'Jordan Blake', 330, false],
  ['at the top of a tall window', 1366, 1000, 'Priya Nair', 0, false],
  ['on a phone', 390, 844, 'Priya Nair', 1080, false],
] as const) {
  test(`${where}, with someone open, the sliders keep their place when one is let go`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    await page.goto('./')
    await fontsReady(page)
    await person(page, name).click()
    await page.evaluate((to) => window.scrollTo(0, to), scrolled)
    const slider = page.getByRole('slider', { name: 'Tickets closed', exact: true })
    const top = async (place: typeof slider) => (await place.boundingBox())?.y ?? Number.NaN
    const sliderBefore = await top(slider)
    const { x, width: long } = (await slider.boundingBox()) as { x: number; width: number }
    await page.mouse.move(x + long * 0.4, sliderBefore + 15)
    await page.mouse.down()
    await page.mouse.move(x + long * 0.87, sliderBefore + 15, { steps: 5 })
    await expect(page.locator('.held')).toHaveCount(1)
    expect(await top(slider), 'while it moves').toBe(sliderBefore)
    await expect(person(page, name), 'before').toBeInViewport({ ratio: 1 })
    const nameBefore = await top(person(page, name))
    await page.mouse.up()
    await expect(page.locator('.held')).toHaveCount(0)
    // From the tenth place to the seventh, or from the first to the second.
    const place = (await readPayouts(page)).findIndex(([one]) => one === name)
    expect(place + 1).toBe(name === 'Jordan Blake' ? 7 : 2)
    expect(Math.abs((await top(slider)) - sliderBefore), 'let go').toBeLessThan(2)
    if (follows) expect(Math.abs((await top(person(page, name))) - nameBefore)).toBeLessThan(2)
    // On a phone, Priya Nair drops below the window: the sliders come first.
    if (width > 900) await expect(person(page, name)).toBeInViewport({ ratio: 1 })
  })
}

test('the whole of the name’s cell opens a person, and so does the keyboard', async ({ page }) => {
  await page.goto('./')
  const cell = page.getByRole('rowheader', { name: 'Mei Tan', exact: true })
  const { width, height } = (await cell.boundingBox()) as { width: number; height: number }
  await cell.click({ position: { x: width - 2, y: height - 3 } })
  await expect(page.locator('.working')).toHaveCount(1)

  const button = person(page, 'Mei Tan')
  // A click doesn’t focus a button in WebKit.
  await button.focus()
  await page.keyboard.press('Enter')
  await expect(button).toHaveAttribute('aria-expanded', 'false')
  await expect(page.locator('.working')).toHaveCount(0)
  await page.keyboard.press('Tab')
  await expect(person(page, 'Dana Reyes')).toBeFocused()
  await page.keyboard.press('Space')
  await expect(page.locator('.working')).toHaveCount(1)
  await expect(person(page, 'Dana Reyes')).toHaveAttribute('aria-expanded', 'true')
})

test('a click on any figure in the row opens the person, and the figures can still be selected', async ({
  page,
}) => {
  await page.goto('./')
  await fontsReady(page)
  const row = page.locator('.payouts tbody', { hasText: 'Mei Tan' }).locator('tr').first()
  const cells = row.locator('td')
  const button = person(page, 'Mei Tan')
  await cells.nth(0).click()
  await expect(button).toHaveAttribute('aria-expanded', 'true')
  await cells.nth(3).click()
  await expect(button).toHaveAttribute('aria-expanded', 'false')

  // A drag across the figures, to copy them.
  const [from, to] = [await cells.nth(1).boundingBox(), await cells.nth(3).boundingBox()]
  if (!from || !to) throw new Error('The figures are not on the page')
  const y = from.y + from.height / 2
  await page.mouse.move(from.x + 10, y)
  await page.mouse.down()
  await page.mouse.move(to.x + to.width - 4, y, { steps: 5 })
  await page.mouse.up()
  const selected = () => page.evaluate(() => getSelection()?.toString())
  expect(await selected()).toMatch(/\$500\.00\s+\$387\.50\s+−\$112\.50/)
  await expect(button).toHaveAttribute('aria-expanded', 'false')
  // The keyboard isn't held up by what is selected.
  await button.focus()
  await page.keyboard.press('Enter')
  await expect(button).toHaveAttribute('aria-expanded', 'true')

  // The first of two quick clicks counts, and the second only selects. A person leaves a moment between.
  const x = to.x - to.width / 2
  await page.mouse.click(x, y)
  await page.waitForTimeout(100)
  await page.mouse.down({ clickCount: 2 })
  await page.mouse.up({ clickCount: 2 })
  expect(await selected()).not.toBe('')
  await expect(button).toHaveAttribute('aria-expanded', 'false')
  // A click on what is selected still opens, and one in the working doesn't close it.
  await cells.nth(2).click()
  await expect(button).toHaveAttribute('aria-expanded', 'true')
  await page.locator('.working .reason').click()
  await expect(button).toHaveAttribute('aria-expanded', 'true')
})

test('with names hidden, an opened person’s name is nowhere on the page', async ({ page }) => {
  await page.goto('./')
  await openEveryone(page)
  await page.getByLabel(compareCopy.hideNames).check()
  await expect(person(page, 'Person 1')).toHaveAttribute('aria-expanded', 'true')
  await expect(page.locator('.working')).toHaveCount(people.length)
  // Ids too: the sample's are first names.
  const anyName = new RegExp(`\\b(${people.flatMap((name) => name.split(' ')).join('|')})\\b`, 'i')
  for (const media of ['screen', 'print'] as const) {
    await page.emulateMedia({ media })
    expect(await page.locator('body').innerHTML()).not.toMatch(anyName)
    expect(await page.locator('body').ariaSnapshot()).not.toMatch(anyName)
  }
})

test('with everyone open, the engine finds nothing wrong and nothing runs off the side', async ({
  page,
}) => {
  await page.goto('./')
  await fontsReady(page)
  await openEveryone(page)
  await moveSlider(page, 'Tickets closed', 52)
  await moveSlider(page, 'Solved first time', 1)
  for (const width of [1280, 900, 360]) {
    await page.setViewportSize({ width, height: 812 })
    const wide = await page.evaluate(() =>
      [document.documentElement, ...document.querySelectorAll('.working *')]
        .filter(
          (el) => el.scrollWidth > el.clientWidth && getComputedStyle(el).display !== 'inline',
        )
        .map((el) => el.outerHTML.slice(0, 200)),
    )
    expect(wide, `wider than its place at ${width}`).toEqual([])
    if (width !== 900) expect(await accessibilityProblems(page)).toEqual([])
  }
  await page.getByLabel(compareCopy.hideNames).check()
  expect(await accessibilityProblems(page), 'with names hidden').toEqual([])
})

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 664 } })
  test('a name is tall enough for a finger', async ({ page }) => {
    await page.goto('./')
    await fontsReady(page)
    for (const cell of await page.locator('.payouts tbody th').all()) {
      // Firefox gives 43.9999 for 44 where the table starts between two pixels.
      expect((await cell.boundingBox())?.height).toBeGreaterThan(43.99)
    }
  })
})
