// The sliders as a person moves them: by mouse, by keyboard and by touch. compare.spec.ts checks the
// figures against sums worked out by hand. Here they are checked against the app's own logic, so that
// many more moves can be.
import { expect, type Page, test } from '@playwright/test'
import { change, compareCopy, money, score, weight } from '../src/copy/compare.ts'
import { weightsCopy } from '../src/copy/weights.ts'
import { sampleScenario } from '../src/data/sampleScenario.ts'
import { compare } from '../src/logic/compare.ts'
import { moveWeight, WEIGHT_UNITS } from '../src/logic/weights.ts'
import { chooseTheme, moveSlider, readPayouts, themes } from './helpers.ts'

const { measures } = sampleScenario
const START = measures.map((measure) => measure.weightTenths)

const slider = (page: Page, index: number) =>
  page.getByRole('slider', { name: measures[index].name, exact: true })

/** The page after one slider has gone from the start to a percentage. */
async function expectMoved(page: Page, index: number, percent: number, list: 'sorted' | 'held') {
  const { weights } = moveWeight({ weights: START }, index, percent * WEIGHT_UNITS)
  expect(weights.reduce((sum, one) => sum + one)).toBe(100 * WEIGHT_UNITS)
  await expect(page.locator('.weight span')).toHaveText(weights.map(weight))

  const { people, costs } = compare(sampleScenario, weights)
  const rows = people.map(({ performer, total, payouts, difference }) => [
    performer.name,
    score(total),
    money(payouts[0]),
    money(payouts[1]),
    change(difference),
  ])
  if (list === 'held') {
    const order = compare(sampleScenario, START).people.map(({ performer }) => performer.name)
    rows.sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]))
  }
  await expect.poll(async () => (await readPayouts(page)).slice(0, -1)).toEqual(rows)
  await expect(page.locator('.person > text:first-of-type')).toHaveText(rows.map((row) => row[0]))
  await expect(page.locator('.cost')).toHaveText(
    `Total costPlan A ${money(costs[0])}Plan B ${money(costs[1])}`,
  )
  // The lines between those who gain, stay the same and lose only fit a sorted list.
  const lines = () =>
    page
      .locator('.payouts tbody + tbody > tr:first-child > th')
      .evaluateAll((cells) => new Set(cells.map((el) => getComputedStyle(el).borderTop)).size)
  await expect.poll(lines, 'kinds of line between people').toBe(list === 'held' ? 1 : 2)
}

/** Where a slider's handle is at a percentage. */
async function handle(page: Page, index: number) {
  await slider(page, index).scrollIntoViewIfNeeded()
  const box = await slider(page, index).boundingBox()
  if (!box) throw new Error('The slider is not on the page')
  const width = 14 // Form's --thumb-width
  return {
    x: (percent: number) => box.x + width / 2 + (percent / 100) * (box.width - width),
    y: box.y + box.height / 2,
  }
}

/** Keeps everything a screen reader is told from now on, apart from the slider's own value. */
const listen = (page: Page) =>
  page.getByRole('status').evaluate((status) => {
    const told: string[] = []
    Object.assign(window, { told })
    new MutationObserver(() => {
      if (status.textContent) told.push(status.textContent)
    }).observe(status, { childList: true, characterData: true, subtree: true })
  })
const told = (page: Page) => page.evaluate(() => (window as unknown as { told: string[] }).told)

test('the moves below do change the order', () => {
  const order = (weights: readonly number[]) =>
    compare(sampleScenario, weights).people.map(({ performer }) => performer.id)
  for (const index of measures.keys()) {
    const { weights } = moveWeight({ weights: START }, index, 62 * WEIGHT_UNITS)
    expect(order(weights)).not.toEqual(order(START))
  }
})

for (const [index, { name }] of measures.entries()) {
  test(`${name}: a drag updates every figure, and people move once it is let go`, async ({
    page,
  }) => {
    await page.goto('/')
    await listen(page)
    const { x, y } = await handle(page, index)
    const start = START[index] / WEIGHT_UNITS
    await page.mouse.move(x(start), y)
    await page.mouse.down()
    for (const percent of [48, 75, 62]) {
      await page.mouse.move(x(percent), y, { steps: 4 })
      await expectMoved(page, index, percent, 'held')
    }
    // Let go away from the slider, as a hand does.
    await page.mouse.move(x(62), y - 60)
    await page.mouse.up()
    await expectMoved(page, index, 62, 'sorted')
    expect(await told(page)).toHaveLength(1)

    // Through 100 and back in one go, which the browser itself doesn't report as a finished move.
    await page.mouse.move(x(62), y)
    await page.mouse.down()
    await page.mouse.move(x(100), y, { steps: 4 })
    await expect(page.locator('.weight span').nth(index)).toHaveText('100%')
    await page.mouse.move(x(62), y, { steps: 4 })
    await page.mouse.up()
    await expectMoved(page, index, 62, 'sorted')
    expect(await told(page)).toHaveLength(2)

    await page.mouse.move(x(62), y)
    await page.mouse.down()
    await page.mouse.move(x(start), y, { steps: 4 })
    await page.mouse.up()
    await expectMoved(page, index, start, 'sorted')
  })

  test(`${name}: the arrow keys move whole percents, and people move once they rest`, async ({
    page,
  }) => {
    await page.clock.install()
    await page.goto('/')
    await listen(page)
    // From here on, time passes only when told to.
    await page.clock.pauseAt(Date.now() + 60_000)
    const start = START[index] / WEIGHT_UNITS
    const input = slider(page, index)
    for (let percent = start + 1; percent <= start + 22; percent++) await input.press('ArrowRight')
    await page.clock.runFor(900)
    await expectMoved(page, index, start + 22, 'held')
    expect(await told(page)).toEqual([])
    await page.clock.runFor(100)
    await expectMoved(page, index, start + 22, 'sorted')
    expect(await told(page)).toHaveLength(1)

    for (let i = 0; i < 22; i++) await input.press('ArrowLeft')
    await expect(page.locator('.payouts')).toHaveClass(/held/)
    // Leaving the slider lets go of it at once.
    await input.press('Tab')
    await expectMoved(page, index, start, 'sorted')
  })
}

test('Reset brings the start back, even right after a key press', async ({ page }) => {
  await page.clock.install()
  await page.goto('/')
  await listen(page)
  await page.clock.pauseAt(Date.now() + 60_000)
  const reset = page.getByRole('button', { name: weightsCopy.reset })
  await slider(page, 0).fill('620')
  await slider(page, 1).fill('130')
  await reset.click()
  await expectMoved(page, 0, 40, 'sorted')

  // As a screen reader may press it, without the slider losing focus first.
  await slider(page, 2).press('ArrowRight')
  await reset.dispatchEvent('click')
  await page.clock.runFor(5000)
  await expectMoved(page, 0, 40, 'sorted')

  // The start is also what the next move works from.
  await slider(page, 0).fill('620')
  await expectMoved(page, 0, 62, 'sorted')
  expect((await told(page)).at(-1)).toBe(
    'Tickets closed 62%. The others are now: Solved first time 19%, Customer rating 19%.',
  )
  await reset.press('Enter')
  await expectMoved(page, 0, 40, 'sorted')
  expect((await told(page)).at(-1)).toBe(
    'Weights reset: Tickets closed 40%, Solved first time 30%, Customer rating 30%.',
  )
})

test('a slider left on a tenth reaches the whole percents beside it', async ({ page }) => {
  await page.goto('/')
  const shown = page.locator('.weight span')
  const leaveOnTenth = async () => {
    await page.getByRole('button', { name: weightsCopy.reset }).click()
    await slider(page, 0).fill('450')
    await expect(shown).toHaveText(['45%', '27.5%', '27.5%'])
  }
  await leaveOnTenth()
  await slider(page, 1).press('ArrowRight')
  await expect(shown.nth(1)).toHaveText('28%')
  await leaveOnTenth()
  await slider(page, 1).press('ArrowLeft')
  await expect(shown.nth(1)).toHaveText('27%')
  await leaveOnTenth()
  const { x, y } = await handle(page, 1)
  await page.mouse.move(x(27.5), y)
  await page.mouse.down()
  await page.mouse.move(x(28), y)
  await expect(shown.nth(1)).toHaveText('28%')
  await page.mouse.move(x(27), y)
  await expect(shown.nth(1)).toHaveText('27%')
  await page.mouse.up()
  await expect(page.locator('.payouts')).not.toHaveClass(/held/)
})

test('a drag too short to change the weight leaves the handle on it', async ({ page }) => {
  await page.goto('/')
  const { x, y } = await handle(page, 0)
  await page.mouse.move(x(40), y)
  await page.mouse.down()
  await page.mouse.move(x(40.4), y)
  await page.mouse.up()
  await expect(slider(page, 0)).toHaveValue('400')
  await slider(page, 0).press('ArrowLeft')
  await expect(page.locator('.weight span').first()).toHaveText('39%')
})

test('the panel says what the weights changed the most, against the start', async ({ page }) => {
  await page.goto('/')
  const hint = page.locator('.biggest')
  await expect(hint).toHaveText(
    'Move a weight and the others adjust. The biggest change shows here.',
  )
  // Figures from the hand-worked tables in compare.spec.ts.
  await moveSlider(page, 'Tickets closed', 50)
  const jordan = 'Biggest change from the start: Jordan Blake: −$500.00 to −$237.50'
  await expect(hint).toHaveText(jordan)
  const place = sampleScenario.performers.findIndex(({ id }) => id === 'jordan')
  await page.getByLabel(compareCopy.hideNames).check()
  await expect(hint).toHaveText(jordan.replace('Jordan Blake', `Person ${place + 1}`))
  // Another move is still set against the start, not against the last one.
  await moveSlider(page, 'Tickets closed', 41)
  await moveSlider(page, 'Tickets closed', 50)
  await expect(hint).toContainText('−$500.00 to −$237.50')
  await page.getByRole('button', { name: weightsCopy.reset }).click()
  await expect(hint).toHaveText(
    'Move a weight and the others adjust. The biggest change shows here.',
  )

  // It follows a held slider, where the eye is.
  const { x, y } = await handle(page, 0)
  await page.mouse.move(x(40), y)
  await page.mouse.down()
  await page.mouse.move(x(50), y, { steps: 4 })
  await expect(page.locator('.payouts')).toHaveClass(/held/)
  await expect(hint).toContainText('−$500.00 to −$237.50')
  await page.mouse.up()
})

for (const theme of themes) {
  test(`${theme}: whatever the weights, the texts above the sliders never move them`, async ({
    page,
  }) => {
    await page.goto('/')
    await chooseTheme(page, theme)
    for (const width of [1366, 700, 390, 340]) {
      await page.setViewportSize({ width, height: 700 })
      const places = await page.evaluate(async () => {
        const sliders = [...document.querySelectorAll<HTMLInputElement>('input[type=range]')]
        const reset = document.querySelector<HTMLButtonElement>('.top > button')
        const seen = new Set<string>()
        const look = async () => {
          await new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
          const tops = sliders.map((el) => Math.round(el.getBoundingClientRect().top + scrollY))
          seen.add(tops.join())
        }
        await look()
        for (const slider of sliders) {
          for (let units = 0; units <= 1000; units += 70) {
            slider.value = String(units)
            slider.dispatchEvent(new Event('input', { bubbles: true }))
            await look()
          }
          reset?.click()
          await look()
        }
        return [...seen]
      })
      expect(places, `where the sliders were at ${width}`).toHaveLength(1)
    }
  })
}

test('a screen reader hears that the sliders are weights', async ({ page }) => {
  await page.goto('/')
  const group = page.getByRole('group', { name: weightsCopy.heading, exact: true })
  await expect(group.getByRole('slider')).toHaveCount(measures.length)
})

test('a small laptop window shows the sliders, Reset and the total cost, and keeps them', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 650 })
  await page.goto('/')
  await expect(page.locator('.weights')).toBeInViewport({ ratio: 1 })
  await page.locator('.payouts tfoot').scrollIntoViewIfNeeded()
  await expect(page.locator('.person').first()).not.toBeInViewport()
  await expect(page.locator('.weights')).toBeInViewport({ ratio: 1 })
})

test.describe('by touch', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 664 } })

  test('a tap moves each slider, and shows them all with Reset and the total cost', async ({
    page,
  }) => {
    await page.goto('/')
    for (const index of measures.keys()) {
      const { x, y } = await handle(page, index)
      await page.touchscreen.tap(x(62), y)
      await expectMoved(page, index, 62, 'sorted')
      await page.getByRole('button', { name: weightsCopy.reset }).tap()
      await expectMoved(page, index, START[index] / WEIGHT_UNITS, 'sorted')
    }
    await page.locator('.cost').scrollIntoViewIfNeeded()
    await expect(page.locator('.weights')).toBeInViewport({ ratio: 1 })
  })

  test('a finger drags each slider, and people move once it is lifted', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'Playwright can only tap in the other engines')
    await page.goto('/')
    const devtools = await page.context().newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number, y?: number) =>
      devtools.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: x === undefined || y === undefined ? [] : [{ x, y }],
      })
    for (const index of measures.keys()) {
      const { x, y } = await handle(page, index)
      await touch('touchStart', x(START[index] / WEIGHT_UNITS), y)
      for (const percent of [48, 75, 62]) {
        await touch('touchMove', x(percent), y)
        await expectMoved(page, index, percent, 'held')
      }
      await touch('touchEnd')
      await expectMoved(page, index, 62, 'sorted')
      await page.getByRole('button', { name: weightsCopy.reset }).tap()
    }
  })
})
