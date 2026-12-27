import { readFileSync } from 'node:fs'
import { expect, type Page, test } from '@playwright/test'
import { compareCopy } from '../src/copy/compare.ts'
import { fileButtonsCopy } from '../src/copy/fileButtons.ts'
import { teamCopy } from '../src/copy/team.ts'
import { weightsCopy } from '../src/copy/weights.ts'
import { sampleScenario } from '../src/data/sampleScenario.ts'
import { fontsReady, moveSlider, readCosts, readMarks, readPayouts } from './helpers.ts'

// Worked out outside the app: the table in docs/decisions/kickoff.md, then the same sums at 50/25/25.
const AT_START = [
  ['Priya Nair', '88', '$0.00', '$440.00', '+$440.00'],
  ['Luis Ortega', '81.5', '$0.00', '$407.50', '+$407.50'],
  ['Eva Lind', '77', '$0.00', '$385.00', '+$385.00'],
  ['Sam Okafor', '45', '$0.00', '$0.00', '$0.00'],
  ['Alex Kim', '11.5', '$0.00', '$0.00', '$0.00'],
  ['Noor Hassan', '93.5', '$500.00', '$467.50', '−$32.50'],
  ['Mei Tan', '77.5', '$500.00', '$387.50', '−$112.50'],
  ['Dana Reyes', '57', '$500.00', '$285.00', '−$215.00'],
  ['Tom Walsh', '56', '$500.00', '$280.00', '−$220.00'],
  ['Jordan Blake', '42', '$500.00', '$0.00', '−$500.00'],
  ['Total cost', '', '$2,500.00', '$2,652.50', '+$152.50'],
]
const AROUND_AT_START = {
  result: [
    '3 people gainLargest gain: Priya Nair, +$440.00',
    '2 the same',
    '5 people loseLargest loss: Jordan Blake, −$500.00Total score 42: under 50 pays $0',
  ],
  costs: [
    ['Plan A', '$2,500.00', '$5,000.00', '$5,000.00'],
    ['Plan B', '$2,652.50', '$5,000.00', '$6,000.00'],
  ],
  marks: [
    [
      'Luis Ortega',
      'Near-miss under Plan A: Tickets closed at 108 is 2 below the 110 that pays $500.00.',
    ],
    [
      'Sam Okafor',
      'Near-miss under Plan B: a total score of 45 is 5 below the minimum of 50. Without the minimum, it would pay $225.00.',
    ],
    [
      'Noor Hassan',
      'High total score, lower pay: 93.5 is in the top quarter of the team, and Plan B pays $32.50 less.',
    ],
  ],
}
const TICKETS_AT_50 = [
  ['Priya Nair', '81.6667', '$0.00', '$408.33', '+$408.33'],
  ['Luis Ortega', '79.5833', '$0.00', '$397.92', '+$397.92'],
  ['Eva Lind', '66.25', '$0.00', '$331.25', '+$331.25'],
  ['Sam Okafor', '43.75', '$0.00', '$0.00', '$0.00'],
  ['Alex Kim', '13.75', '$0.00', '$0.00', '$0.00'],
  ['Noor Hassan', '91.25', '$500.00', '$456.25', '−$43.75'],
  ['Mei Tan', '79.1667', '$500.00', '$395.83', '−$104.17'],
  ['Tom Walsh', '66.6667', '$500.00', '$333.33', '−$166.67'],
  ['Dana Reyes', '63.3333', '$500.00', '$316.67', '−$183.33'],
  ['Jordan Blake', '52.5', '$500.00', '$262.50', '−$237.50'],
  ['Total cost', '', '$2,500.00', '$2,902.08', '+$402.08'],
]
const AROUND_AT_50 = {
  result: [
    '3 people gainLargest gain: Priya Nair, +$408.33',
    '2 the same',
    '5 people loseLargest loss: Jordan Blake, −$237.50Total score 52.5: 52.5% of $500',
  ],
  costs: [
    ['Plan A', '$2,500.00', '$5,000.00', '$5,000.00'],
    ['Plan B', '$2,902.08', '$5,000.00', '$6,000.00'],
  ],
  // Sam's total is now 43.75, more than 5 points under the minimum.
  marks: [
    AROUND_AT_START.marks[0],
    [
      'Noor Hassan',
      'High total score, lower pay: 91.25 is in the top quarter of the team, and Plan B pays $43.75 less.',
    ],
  ],
}

/** Each person's name, bar lengths turned back into dollars, zeros and difference, as the chart draws them. */
const chartRows = (page: Page) =>
  page.locator('.chart').evaluate((chart) => {
    const width = (el: Element) => el.getBoundingClientRect().width
    const grid = [...chart.querySelectorAll('.grid')].map((line) => line.getBoundingClientRect().x)
    const dollar = (grid[grid.length - 1] - grid[0]) / 600
    return [...chart.querySelectorAll('.person')].map((person) => {
      const name = person.querySelector('.name')?.textContent
      const difference = person.querySelector('.difference')?.textContent
      const zeros = [...person.querySelectorAll('.zero')].map((text) => text.textContent)
      const rects = [...person.querySelectorAll('rect:not(.square)')]
      const bars = rects.map((bar) => width(bar) / dollar)
      // The square before a "$0" says whose it is, and stands where that plan's bar would.
      const square = person.querySelector('.square')
      const zeroPlan = rects.findIndex((bar) => bar.getAttribute('class') === square?.classList[1])
      const inPlace = square?.getAttribute('y') === rects[zeroPlan]?.getAttribute('y')
      return {
        name,
        bars,
        zeros,
        zeroPlan,
        inPlace,
        difference,
      }
    })
  })

async function expectFigures(page: Page, expected: string[][], around: typeof AROUND_AT_START) {
  await expect.poll(() => readPayouts(page)).toEqual(expected)
  await expect(page.locator('.result li')).toHaveText(around.result)
  expect(await readCosts(page)).toEqual(around.costs)
  expect(await readMarks(page)).toEqual(around.marks)
  // The square says which plan pays more: Plan B's for a gain, Plan A's for a loss.
  const squares = await page
    .locator('.payouts tbody tr:first-child td:last-child')
    .evaluateAll((cells) => cells.map((cell) => cell.querySelector('rect')?.getAttribute('class')))
  const plans = new Map([
    ['+', 'bar-1'],
    ['−', 'bar-0'],
  ])
  expect(squares).toEqual(expected.slice(0, -1).map((row) => plans.get(row[4][0])))
  const chart = await chartRows(page)
  expect(chart.map((row) => [row.name, row.difference])).toEqual(
    expected.slice(0, -1).map((row) => [row[0], row[4]]),
  )
  for (const [i, { name, bars, zeros, zeroPlan, inPlace }] of chart.entries()) {
    // A payout of nothing has no bar, so the chart says so.
    const paid = expected[i].slice(2, 4)
    const unpaid = paid.filter((amount) => amount === '$0.00')
    const words = [[], ['$0'], ['$0 under both plans']]
    expect(zeros, name).toEqual(words[unpaid.length])
    expect(zeroPlan, name).toBe(unpaid.length === 1 ? paid.indexOf('$0.00') : -1)
    expect(inPlace, name).toBe(true)
    for (const plan of [0, 1]) {
      const paid = Number(expected[i][2 + plan].replace('$', ''))
      expect(Math.abs(bars[plan] - paid), `${name}, bar ${plan}`).toBeLessThan(5)
    }
  }
}

for (const [device, width, height] of [
  ['laptop', 1280, 720],
  ['phone', 375, 812],
] as const) {
  test.describe(`on a ${device}`, () => {
    test.use({ viewport: { width, height } })

    test('the sample shows every payout, both totals and the notice', async ({ page }) => {
      await page.goto('/')
      await expectFigures(page, AT_START, AROUND_AT_START)
      await expect(page.getByRole('note')).toHaveText(compareCopy.notice)
      await expect(page.getByRole('note')).toBeVisible()
      const rules = [
        'Plan A pays $500 when Tickets closed is 110 or more, and nothing below that.',
        'Plan B pays the total score as a percentage of $500, up to a 120% cap, and nothing below a minimum of 50.',
      ]
      await expect(page.locator('.compare .rule')).toHaveText(rules)
      await page.emulateMedia({ media: 'print' })
      await expect(page.getByRole('note')).toHaveText(compareCopy.notice)
      await expect(page.getByRole('note')).toBeVisible()
      await expect(page.locator('.summary .rule')).toHaveText(rules)
    })

    test('moving a slider updates every figure, and nothing runs off the side', async ({
      page,
    }) => {
      await page.goto('/')
      const slider = page.getByRole('slider', { name: 'Tickets closed' })
      await moveSlider(page, 'Tickets closed', 50)
      await expectFigures(page, TICKETS_AT_50, AROUND_AT_50)
      await expect(page.locator('.weight span')).toHaveText(['50%', '25%', '25%'])
      await expect(slider).toHaveAttribute('aria-valuetext', '50%')
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBe(0)

      await slider.press('ArrowRight')
      await expect(page.locator('.weight span')).toHaveText(['51%', '24.5%', '24.5%'])
      await moveSlider(page, 'Tickets closed', 40)
      await expectFigures(page, AT_START, AROUND_AT_START)
    })

    test('hiding names leaves none on the page, on screen or on paper', async ({ page }) => {
      const names = sampleScenario.performers.map(({ name }) => name)
      // Entry order, so the largest gain is Person 2's, not Person 1's.
      const numbered = (row: string[]) => `Person ${names.indexOf(row[0]) + 1}`
      const anyName = new RegExp(`\\b(${names.join(' ').split(' ').join('|')})\\b`)
      const shown = async () => [
        await page.content(),
        await page.locator('body').ariaSnapshot(),
        await page.title(),
      ]

      await page.goto('/')
      // Proof that the search would find one.
      for (const text of (await shown()).slice(0, 2)) expect(text).toMatch(anyName)
      await page.getByLabel(compareCopy.hideNames).press('Space')
      await expect
        .poll(async () => (await readPayouts(page)).map((row) => row[0]))
        .toEqual([...AT_START.slice(0, -1).map(numbered), 'Total cost'])
      expect((await chartRows(page)).map((row) => row.name)).toEqual(
        AT_START.slice(0, -1).map(numbered),
      )
      for (const text of await shown()) expect(text).not.toMatch(anyName)
      await moveSlider(page, 'Tickets closed', 50)
      await expect(page.locator('.result')).toContainText('Largest gain: Person 2, +$408.33')
      for (const text of await shown()) expect(text).not.toMatch(anyName)
      await page.emulateMedia({ media: 'print' })
      for (const text of await shown()) expect(text).not.toMatch(anyName)

      await page.emulateMedia({ media: 'screen' })
      await page.getByLabel(compareCopy.hideNames).click()
      await expectFigures(page, TICKETS_AT_50, AROUND_AT_50)
    })

    test('the keyboard reaches every control, in the order they are read', async ({
      page,
      browserName,
    }) => {
      await page.goto('/')
      const term = (name: string) => page.locator('main').getByRole('button', { name, exact: true })
      // On Windows, Playwright's WebKit passes over links, with Tab and with Alt+Tab. On CI's Linux it doesn't.
      const passesLinks = browserName === 'webkit' && process.platform === 'win32'
      // The costs stand above the chart on a laptop, and below the sliders on a phone.
      const costs = [term('goal')]
      const inOrder = [
        page.getByRole('button', { name: fileButtonsCopy.open }),
        page.getByRole('button', { name: teamCopy.makeMine }),
        ...(passesLinks ? [] : await page.locator('nav').getByRole('link').all()),
        page.locator('.result .term'),
        ...(device === 'laptop' ? costs : []),
        page.getByLabel(compareCopy.hideNames),
        term('total score'),
        term('cap'),
        term('minimum'),
        term('Weights'),
        page.getByRole('button', { name: weightsCopy.reset }),
        ...(await page.getByRole('slider').all()),
        ...(passesLinks ? [] : [page.locator('.volume').getByRole('link')]),
        ...(device === 'phone' ? costs : []),
      ]
      for (const control of inOrder) {
        await page.keyboard.press('Tab')
        await expect(control).toBeFocused()
        const outline = await control.evaluate((el) => getComputedStyle(el).outlineStyle)
        expect(outline).toBe('solid')
      }
    })
  })
}

test('the first lines say what the two plans are, and that the team is invented', async ({
  page,
}) => {
  await page.goto('/')
  await expect(page.locator('.result h2')).toHaveText('Sample support team, all invented')
  await expect(page.locator('.lead')).toHaveText(
    'If last quarter repeated, with a scorecard of 3 measures (Plan B) in place of a bonus on Tickets closed alone (Plan A):',
  )
})

test('when several lose the most, none of them is named as if alone', async ({ page }) => {
  await page.goto('/')
  await moveSlider(page, 'Tickets closed', 30)
  const loss = page.locator('.result li').last()
  await expect(loss).toHaveText(
    '5 people loseLargest loss: 2 people, −$500.00 eachTotal scores under 50 pay $0',
  )
})

test('a small laptop window opens on all ten people', async ({ page }) => {
  // Assumed: what a browser leaves of a 1366 by 768 screen.
  await page.setViewportSize({ width: 1366, height: 650 })
  await page.goto('/')
  await expect(page.locator('.person')).toHaveCount(10)
  await expect(page.locator('.person').last()).toBeInViewport({ ratio: 0.9 })
})

test('a plan that pays only for volume says so, with its study', async ({ page }) => {
  await page.goto('/')
  const warning = page.locator('.volume')
  await expect(warning).toHaveText(
    'Plan A pays only for how much gets done, not how well. That can pull effort away from quality, though not always: Hong et al., 2018',
  )
  // The address must be one that docs/evidence.md marks as checked, and carry nothing else.
  const address = await warning.getByRole('link').getAttribute('href')
  const evidence = readFileSync('docs/evidence.md', 'utf8').split('\n')
  expect(evidence.find((line) => line.includes(`(${address})`))).toContain('| checked')

  const sliders = page.getByRole('slider')
  const before = await sliders.first().boundingBox()
  await moveSlider(page, 'Tickets closed', 100)
  await expect(warning).toContainText('Plan A and Plan B pay only for how much gets done')
  expect(await sliders.first().boundingBox(), 'the sliders stay where they are').toEqual(before)
})

test('a phone shows the result, then the chart, then the sliders, and the rest below', async ({
  page,
}) => {
  // Assumed: what a phone's browser leaves of a screen 844 pixels high.
  await page.setViewportSize({ width: 390, height: 664 })
  await page.goto('/')
  await fontsReady(page)
  await expect(page.locator('.result')).toBeInViewport({ ratio: 1 })
  // Browsers round the box around it, by less than a pixel.
  await expect(page.locator('.person').first()).toBeInViewport({ ratio: 0.99 })
  const inOrder = ['.result', '.chart', '.weights', '.costs', '.notice', '.payouts']
  const ends = async () => {
    const boxes = await Promise.all(
      inOrder.map((part) => page.locator(`.compare ${part}`).boundingBox()),
    )
    return boxes.map((box) => ({ top: box?.y ?? 0, bottom: (box?.y ?? 0) + (box?.height ?? 0) }))
  }
  const places = await ends()
  for (const [i, { top }] of places.slice(1).entries()) {
    expect(top, inOrder[i + 1]).toBeGreaterThan(places[i].bottom)
  }
  // Turned on its side or in a wider window, the page changes with it.
  await page.setViewportSize({ width: 1000, height: 664 })
  await expect.poll(async () => (await ends())[3].top < (await ends())[1].top).toBe(true)
})

test('a slider move redraws every payout quickly', async ({ page, browserName }) => {
  await page.goto('/')
  await fontsReady(page)
  // Timed inside the page, from the slider's event to just after the next frame is drawn.
  const times = await page.evaluate(async () => {
    const slider = document.querySelector<HTMLInputElement>('input[type=range]')
    const cost = document.querySelector('tfoot td:nth-child(4)')
    if (!slider || !cost) throw new Error('The page has no slider or no total cost')
    const taken: number[] = []
    for (let i = 0; i < 30; i++) {
      const before = cost.textContent
      const start = performance.now()
      slider.value = String(410 + i * 10)
      slider.dispatchEvent(new Event('input', { bubbles: true }))
      await new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
      taken.push(performance.now() - start)
      if (cost.textContent === before) throw new Error(`Move ${i} changed nothing`)
    }
    return taken.sort((a, b) => a - b)
  })
  const [median, slowest] = [times[15], times[29]]
  console.log(
    `${browserName}: slider move ${median.toFixed(1)} ms, slowest ${slowest.toFixed(1)} ms`,
  )
  // The target is 100 ms (docs/decisions/phase-0.md, P0-T4). The limit is loose so CI doesn't flake.
  expect(median).toBeLessThan(500)
})
