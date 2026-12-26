// The working behind each payout, redone by hand. Nothing here uses the app's own logic: every figure
// is read off the page, and the sums are done on whole numbers, as on paper.
import { expect, type Page, test } from '@playwright/test'
import { compareCopy } from '../src/copy/compare.ts'
import { workingCopy } from '../src/copy/working.ts'
import { sampleScenario } from '../src/data/sampleScenario.ts'
import { accessibilityProblems, chooseTheme, moveSlider, readPayouts, themes } from './helpers.ts'

const people = sampleScenario.performers.map(({ name }) => name)
const LOSE = ['Dana Reyes', 'Jordan Blake', 'Mei Tan', 'Noor Hassan', 'Tom Walsh']

const person = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

async function openEveryone(page: Page) {
  const buttons = page.locator('.payouts tbody th').getByRole('button')
  await expect(buttons).toHaveCount(people.length)
  for (const button of await buttons.all()) await button.click()
  await expect(page.locator('.working')).toHaveCount(people.length)
}

/** What is written in one place of each opened person's working, a list per person, as in the table. */
const read = (page: Page, selector: string) =>
  page
    .locator('.working')
    .evaluateAll(
      (rows, inside) =>
        rows.map((row) => [...row.querySelectorAll(inside)].map((el) => el.textContent ?? '')),
      selector,
    )

/** The figures in a text, as whole hundred-millionths. */
const figures = (text: string) =>
  (text.replaceAll(',', '').match(/−?\d+(\.\d+)?/g) ?? []).map((figure) => {
    const [whole, fraction = ''] = figure.replace('−', '').split('.')
    return BigInt(whole + fraction.padEnd(8, '0')) * (figure.startsWith('−') ? -1n : 1n)
  })
const ONE = 10n ** 8n

const least = (a: bigint, b: bigint) => (a < b ? a : b)

/** One figure divided by another, rounded to this many decimals, halves away from zero. */
function divide(top: bigint, bottom: bigint, decimals: number) {
  const step = 10n ** BigInt(8 - decimals)
  const size = (n: bigint) => (n < 0n ? -n : n)
  const [n, d] = [size(top) * ONE, size(bottom) * step]
  const rounded = ((2n * n + d) / (2n * d)) * step
  return top < 0n === bottom < 0n ? rounded : -rounded
}

/** Redoes everyone's three steps from the page alone, checking each figure that is shown. */
async function redoByHand(page: Page) {
  const weights = figures((await page.locator('.weight span').allTextContents()).join(' '))
  expect(weights.reduce((sum, weight) => sum + weight)).toBe(100n * ONE)
  const [[planA, threshold], [bonus, cap, minimum]] = (
    await page.locator('.rule').allTextContents()
  ).map(figures)
  const rows = (await readPayouts(page)).slice(0, -1)
  expect(rows.map(([name]) => name).sort()).toEqual([...people].sort())
  const [measures, sums, totals, plans] = await Promise.all([
    read(page, 'li:nth-child(1) .sum > :first-child'),
    read(page, 'li:nth-child(1) .sum > :last-child'),
    read(page, 'li:nth-child(2) p'),
    read(page, 'li:nth-child(3) .sum > :last-child'),
  ])

  for (const [i, [name, shownTotal, ...shownPay]] of rows.entries()) {
    const scores = measures[i].map((line, m) => {
      const [result, baseline, goal] = figures(line)
      const raw = divide((result - baseline) * 100n, goal - baseline, 4)
      expect(figures(sums[i][m]).slice(0, 6), `${name}: ${line}`).toEqual([
        result,
        baseline,
        goal,
        baseline,
        100n * ONE,
        raw,
      ])
      const limits = sums[i][m].split(', ').slice(1).join(', ')
      if (raw > 120n * ONE) {
        expect(limits).toBe('capped at 120')
        return 120n * ONE
      }
      expect(limits).toBe(result < baseline ? 'below the baseline, so 0' : '')
      return result < baseline ? 0n : raw
    })

    const products = scores.map((score, m) => score * weights[m])
    const total = divide(
      products.reduce((sum, product) => sum + product),
      100n * ONE * ONE,
      4,
    )
    expect(totals[i], name).toHaveLength(1)
    expect(figures(totals[i][0]), `${name}: ${totals[i][0]}`).toEqual([
      ...scores.flatMap((score, m) => [score, weights[m]]),
      total,
    ])
    expect(figures(shownTotal ?? '')).toEqual([total])

    const [tickets] = figures(measures[i][0])
    const pay = [
      tickets >= threshold ? planA : 0n,
      total < minimum ? 0n : divide(bonus * least(total, cap), 100n * ONE * ONE, 2),
    ]
    expect(shownPay.slice(0, 2).map((text) => figures(text ?? '')[0])).toEqual(pay)
    // What each sum comes to is the last figure in it.
    expect(plans[i].map((text) => figures(text).at(-1))).toEqual(pay)
    expect(figures(plans[i][0])).toEqual([tickets, threshold, pay[0]])
    expect(figures(plans[i][1])).toEqual(
      total < minimum ? [total, minimum, 0n] : [bonus, total, pay[1]],
    )
  }
}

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
  // Below its minimum by a little: the mark above the reason has the figures.
  await moveSlider(page, 'Tickets closed', 45)
  await expect(page.locator('.payouts tbody', { hasText: 'Jordan Blake' })).toContainText(
    /total score of 47\.25 is 2\.75 below.*for the near-miss above/s,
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
    expect(await page.locator('main').innerHTML()).not.toMatch(anyName)
    expect(await page.locator('body').ariaSnapshot()).not.toMatch(anyName)
  }
})

test('an opened person changes nothing on paper', async ({ page }) => {
  await page.goto('./')
  await page.emulateMedia({ media: 'print' })
  const height = () => page.locator('main').evaluate((el) => el.getBoundingClientRect().height)
  const closed = await height()
  await page.emulateMedia({ media: 'screen' })
  await openEveryone(page)
  expect(await height()).toBeGreaterThan(closed * 2)
  await page.emulateMedia({ media: 'print' })
  expect(await height()).toBe(closed)
  await expect(page.locator('.working').first()).toBeHidden()
})

for (const theme of themes) {
  test(`${theme}: with everyone open, the engine finds nothing wrong and nothing runs off the side`, async ({
    page,
  }) => {
    await page.goto('./')
    await chooseTheme(page, theme)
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
}

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 664 } })
  test('a name is tall enough for a finger', async ({ page }) => {
    await page.goto('./')
    for (const theme of themes) {
      await chooseTheme(page, theme)
      for (const cell of await page.locator('.payouts tbody th').all()) {
        expect((await cell.boundingBox())?.height).toBeGreaterThanOrEqual(44)
      }
    }
  })
})
