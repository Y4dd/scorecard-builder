// The Scores screen: everyone's scores, in any order, checked against figures worked out by hand.
import { expect, type Locator, type Page, test } from '@playwright/test'
import { navCopy } from '../src/copy/app.ts'
import { compareCopy } from '../src/copy/compare.ts'
import { peopleCopy } from '../src/copy/people.ts'
import { scoresCopy } from '../src/copy/scores.ts'
import { teamCopy } from '../src/copy/team.ts'
import { weightsCopy } from '../src/copy/weights.ts'
import { workingCopy } from '../src/copy/working.ts'
import { sampleScenario } from '../src/data/sampleScenario.ts'
import { TEAM_KEY } from '../src/store/saved.ts'
import type { Scenario } from '../src/types.ts'
import { buildScenario, largeTeam } from './fixtures.ts'
import {
  accessibilityProblems,
  enlarge,
  fontsReady,
  moveSlider,
  placeScenario,
  sideways,
  typeInCell,
} from './helpers.ts'

const screen = (page: Page) => page.locator('main.scores')
const headingOf = (page: Page, name: string) =>
  screen(page).getByRole('button', { name, exact: true })
const names = (page: Page) => screen(page).locator('tbody tr:first-child th')
const order = (page: Page) => screen(page).getByRole('status')
/** The words of each person's row, the names apart. */
const figures = (page: Page) =>
  screen(page)
    .locator('tbody tr:first-child')
    .evaluateAll((rows) =>
      Object.fromEntries(
        rows.map((row) => {
          const [name, ...cells] = [...row.children].map((cell) => cell.textContent)
          return [name, cells]
        }),
      ),
    )

async function open(page: Page, baseURL?: string, team?: Scenario) {
  if (team) await placeScenario(page, baseURL as string, TEAM_KEY, team)
  await page.goto('./#scores')
  await expect(page.getByRole('heading', { level: 2, name: scoresCopy.title })).toBeVisible()
}

// The results and totals are in docs/decisions/kickoff.md. The scores are worked out from them by hand.
const below = ' below the baseline'
const cap = ' at the cap'
const kickoff = {
  'Tom Walsh': ['130', `120${cap}`, '62', '10', '4.1', '16.6667', '56'],
  'Priya Nair': ['100', '50', '82', '110', '4.7', '116.6667', '88'],
  'Mei Tan': ['115', '87.5', '75', '75', '4.4', '66.6667', '77.5'],
  'Sam Okafor': ['95', '37.5', '70', '50', '4.3', '50', '45'],
  'Jordan Blake': ['122', '105', '58', `0${below}`, '3.9', `0${below}`, '42'],
  'Luis Ortega': ['108', '70', '79', '95', '4.5', '83.3333', '81.5'],
  'Eva Lind': ['85', '12.5', '85', `120${cap}`, '4.8', `120${cap}`, '77'],
  'Dana Reyes': ['118', '95', '66', '30', '4.2', '33.3333', '57'],
  'Alex Kim': ['90', '25', '61', '5', '4', '0', '11.5'],
  'Noor Hassan': ['112', '80', '81', '105', '4.6', '100', '93.5'],
}
const byTotal = ['Noor', 'Priya', 'Luis', 'Mei', 'Eva', 'Dana', 'Tom', 'Sam', 'Jordan', 'Alex']

test('the sample’s scores and totals are those worked out by hand', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('navigation').getByRole('link', { name: scoresCopy.title }).click()
  await expect(page.getByRole('heading', { level: 2, name: scoresCopy.title })).toBeFocused()
  expect(await figures(page)).toEqual(kickoff)
  await expect(names(page)).toHaveText(byTotal.map((name) => new RegExp(`^${name} `)))
  await expect(screen(page).locator('[colspan="2"]')).toHaveText([
    'Tickets closedWeight 40%Baseline 80Goal 120',
    'Solved first timeWeight 30%Baseline 60Goal 80',
    'Customer ratingWeight 30%Baseline 4Goal 4.6',
  ])
  await expect(screen(page).getByRole('note')).toHaveText(compareCopy.notice)
})

test('where lower is better, a result above the baseline scores 0 and says so', async ({
  page,
  baseURL,
}) => {
  const wait = { ...sampleScenario.measures[0], name: 'Minutes', baseline: 60, goal: 20 }
  const people = buildScenario(
    [
      ['Ann', 64],
      ['Bo', 60],
      ['Cy', 50],
      ['Di', 8],
    ],
    {
      measures: [{ ...wait, weightTenths: 1000 }],
    },
  )
  await open(page, baseURL, people)
  expect(await figures(page)).toEqual({
    Ann: ['64', '0 above the baseline', '0'],
    Bo: ['60', '0', '0'],
    Cy: ['50', '25', '25'],
    Di: ['8', `120${cap}`, '120'],
  })
})

test('every column sorts both ways, and whoever is level stays in the order of entry', async ({
  page,
}) => {
  await page.goto('./')
  await page.getByRole('navigation').getByRole('link', { name: scoresCopy.title }).click()
  const sorted = screen(page).locator('[aria-sort]')
  await expect(sorted).toHaveAttribute('aria-sort', 'descending')
  await expect(sorted).toHaveText('Total score')
  await expect(order(page)).toHaveText('Sorted by total score, highest first.')

  const people = Object.entries(kickoff)
  const measures = sampleScenario.measures.flatMap(({ name }) => [
    `Result on ${name}`,
    `Score on ${name}`,
  ])
  for (const [i, heading] of [...measures, 'Total score'].entries()) {
    const figure = ([, cells]: [string, string[]]) => Number.parseFloat(cells[i])
    // Array.sort keeps those who are level in the order they are in, which is that of entry.
    const highest = people.toSorted((a, b) => figure(b) - figure(a)).map(([name]) => name)
    const lowest = people.toSorted((a, b) => figure(a) - figure(b)).map(([name]) => name)
    const by = `${heading.charAt(0).toLowerCase()}${heading.slice(1)}`
    // The table already has the highest total first, so there the first click turns it round.
    const clicks = [
      [highest, 'descending', `Sorted by ${by}, highest first.`],
      [lowest, 'ascending', `Sorted by ${by}, lowest first.`],
    ] as const
    if (heading === 'Total score') await headingOf(page, 'Person').click()
    for (const [expected, direction, said] of clicks) {
      await headingOf(page, heading).click()
      await expect(names(page)).toHaveText(expected)
      await expect(sorted).toHaveCount(1)
      await expect(sorted).toHaveText(heading)
      await expect(sorted).toHaveAttribute('aria-sort', direction)
      await expect(order(page)).toHaveText(said)
    }
  }

  const named = Object.keys(kickoff).sort()
  await headingOf(page, 'Person').click()
  await expect(names(page)).toHaveText(named)
  await expect(order(page)).toHaveText('Sorted by name, A to Z.')
  await headingOf(page, 'Person').click()
  await expect(names(page)).toHaveText(named.toReversed())
  await expect(order(page)).toHaveText('Sorted by name, Z to A.')
})

test('acceptance test 11: with a blank result someone is Incomplete, last, and has no total', async ({
  page,
  baseURL,
}) => {
  const without = ['noor rating', 'tom tickets', 'tom rating']
  const results = sampleScenario.results.filter(
    ({ performerId, measureId }) => !without.includes(`${performerId} ${measureId}`),
  )
  await open(page, baseURL, { ...sampleScenario, results })
  const shown = await figures(page)
  expect(shown).toEqual({
    ...kickoff,
    'Tom Walsh': ['', '', '62', '10', '', '', ''],
    'Noor Hassan': ['112', '80', '81', '105', '', '', ''],
  })
  await expect(screen(page).locator('.mark')).toHaveText([
    'Incomplete, so left out of both plans: no result for Tickets closed and Customer rating.',
    'Incomplete, so left out of both plans: no result for Customer rating.',
  ])
  for (const heading of ['Person', 'Result on Tickets closed', 'Score on Customer rating']) {
    for (let clicks = 0; clicks < 2; clicks++) {
      await headingOf(page, heading).click()
      await expect(names(page)).toHaveCount(10)
      expect((await names(page).allTextContents()).slice(-2)).toEqual(['Tom Walsh', 'Noor Hassan'])
    }
  }
})

test('opening a person shows the working from Compare', async ({ page }) => {
  await page.goto('./')
  const button = (main: string) =>
    page.locator(`main.${main}`).getByRole('button', { name: 'Eva Lind', exact: true })
  const working = (main: string) => page.locator(`main.${main} .working li`).allTextContents()
  await button('compare').click()
  const expected = await working('compare')
  expect(expected).toHaveLength(3)
  await page.getByRole('navigation').getByRole('link', { name: scoresCopy.title }).click()
  await expect(button('scores')).toHaveAttribute('aria-expanded', 'false')
  await button('scores').focus()
  await page.keyboard.press('Enter')
  await expect(button('scores')).toHaveAttribute('aria-expanded', 'true')
  expect(await working('scores')).toEqual(expected)
  // It stays with the person when the order changes.
  await headingOf(page, 'Person').click()
  await expect(screen(page).locator('tbody:has(.working) tr:first-child th')).toHaveText('Eva Lind')
  await button('scores').click()
  await expect(screen(page).locator('.working')).toHaveCount(0)
})

test('a click on any figure in a row opens that person here too, but not who is Incomplete', async ({
  page,
  baseURL,
}) => {
  const [first] = sampleScenario.results
  const results = sampleScenario.results.filter((one) => one !== first)
  await open(page, baseURL, { ...sampleScenario, results })
  const rows = screen(page).locator('tbody')
  await rows.first().locator('td').last().click()
  await expect(rows.first().locator('.working')).toBeVisible()
  await rows.last().locator('td').nth(3).click()
  await expect(page.locator('.working')).toHaveCount(1)
})

test('a reason for a loss points at nothing that only Compare shows', async ({ page, baseURL }) => {
  // The other way round, Luis loses on a near-miss, which has a mark on Compare and none here.
  await open(page, baseURL, { ...sampleScenario, comparePlanIds: ['plan-b', 'plan-a'] })
  await screen(page).getByRole('button', { name: 'Luis Ortega', exact: true }).click()
  await expect(screen(page).locator('.reason')).toContainText(
    'because 108 doesn’t meet the threshold of 110',
  )
  await expect(screen(page).locator('.reason')).not.toContainText('above')
})

test('without an amount for what was paid, the scores and the total still stand', async ({
  page,
  baseURL,
}) => {
  const paid = { id: 'paid', name: 'Paid last year', type: 'actual' as const }
  await open(page, baseURL, {
    ...sampleScenario,
    plans: [{ ...paid, payoutsCents: { priya: 10_000 } }, sampleScenario.plans[1]],
    comparePlanIds: ['paid', 'plan-b'],
  })
  expect(await figures(page)).toEqual(kickoff)
  await screen(page).getByRole('button', { name: 'Tom Walsh', exact: true }).click()
  const steps = screen(page).locator('.working li')
  await expect(steps.nth(1)).toContainText('120 × 40% + 10 × 30% + 16.6667 × 30% = 56')
  await expect(steps.nth(2)).toHaveText(
    `${workingCopy.payStep}${workingCopy.unpaid([{ name: 'Paid last year' }])}`,
  )
})

test('what is missing is said of the last version while the latest can’t be saved', async ({
  page,
  baseURL,
}) => {
  const [tom, priya] = sampleScenario.performers
  const paid = { id: 'paid', name: 'Paid last year', type: 'actual' as const }
  const others = sampleScenario.performers.filter(({ id }) => id !== priya.id)
  await open(page, baseURL, {
    ...sampleScenario,
    results: sampleScenario.results.slice(1),
    plans: [
      { ...paid, payoutsCents: Object.fromEntries(others.map(({ id }) => [id, 10_000])) },
      sampleScenario.plans[1],
    ],
    comparePlanIds: ['paid', 'plan-b'],
  })
  const to = (title: string) =>
    page.getByRole('navigation').getByRole('link', { name: title, exact: true }).click()
  const row = screen(page).locator('.mark')
  const pay = screen(page).locator('.working li').nth(2)
  const incomplete = 'Incomplete, so left out of both plans: no result for Tickets closed.'
  const unpaid = workingCopy.unpaid([paid])
  await screen(page).getByRole('button', { name: priya.name, exact: true }).click()
  await expect(row).toHaveText(incomplete)
  await expect(pay).toHaveText(`${workingCopy.payStep}${unpaid}`)

  // The name first, so what is filled in after it can't be saved.
  await typeInCell(page, teamCopy.name, '')
  await to(navCopy.screens.people)
  await typeInCell(page, peopleCopy.field(tom, 1, 'Tickets closed'), '130')
  await typeInCell(page, peopleCopy.field(priya, 2, paid.name), '100')
  await to(scoresCopy.title)
  await screen(page).getByRole('button', { name: priya.name, exact: true }).click()
  await expect(row).toHaveText(`Not up to date: ${incomplete}`)
  await expect(pay).toHaveText(`${workingCopy.payStep}Not up to date: ${unpaid}`)

  await typeInCell(page, teamCopy.name, 'North desk')
  await expect(row).toHaveCount(0)
  await expect(pay).not.toContainText(unpaid)
})

for (const own of [true, false]) {
  test(`${own ? 'an own team’s' : 'the sample’s'} scores keep its weights when the sliders are moved, and say so`, async ({
    page,
    baseURL,
  }) => {
    if (own) await placeScenario(page, baseURL as string, TEAM_KEY, sampleScenario)
    await page.goto('./')
    const go = async (name: string) => {
      await page.getByRole('navigation').getByRole('link', { name, exact: true }).click()
      await expect(screen(page)).toHaveCount(name === scoresCopy.title ? 1 : 0)
    }
    const moved = screen(page).locator('.moved')
    await go(scoresCopy.title)
    await expect(moved).toHaveCount(0)

    await go('Compare')
    await moveSlider(page, 'Tickets closed', 70)
    await go(scoresCopy.title)
    await expect(moved).toHaveText(scoresCopy.moved(!own))
    expect(await figures(page)).toEqual(kickoff)
    await screen(page).getByRole('button', { name: 'Noor Hassan', exact: true }).click()
    await expect(screen(page).locator('.working li').nth(1)).toContainText(
      '80 × 40% + 105 × 30% + 100 × 30% = 93.5',
    )

    // Once they are the team's own, the scores use them. Put back, there is nothing to say.
    await go('Compare')
    await page.getByRole('button', { name: own ? weightsCopy.apply : weightsCopy.reset }).click()
    await go(scoresCopy.title)
    await expect(moved).toHaveCount(0)
    const [heading] = await screen(page).locator('[colspan="2"]').allTextContents()
    expect(heading).toContain(own ? 'Weight 70%' : 'Weight 40%')
    // 80 × 70% + 105 × 15% + 100 × 15% = 86.75
    expect((await figures(page))['Noor Hassan'].at(-1)).toBe(own ? '86.75' : '93.5')
  })
}

test('with names hidden on any screen, none is left anywhere on the page', async ({ page }) => {
  await open(page)
  await screen(page).getByRole('button', { name: 'Tom Walsh', exact: true }).click()
  await screen(page).getByLabel(compareCopy.hideNames).check()
  const anyName = new RegExp(
    sampleScenario.performers.flatMap(({ id, name }) => [`\\b${id}\\b`, name]).join('|'),
    'i',
  )
  expect(await page.content()).not.toMatch(anyName)
  // By number, as they were entered, and as a number: 10 comes after 9.
  await headingOf(page, 'Person').click()
  const numbered = sampleScenario.performers.map((_, i) => compareCopy.numbered(i + 1))
  await expect(names(page)).toHaveText(numbered)

  const go = (name: string) => page.getByRole('navigation').getByRole('link', { name }).click()
  await go('Compare')
  await expect(page.locator('main.compare').getByLabel(compareCopy.hideNames)).toBeChecked()
  expect(await page.content()).not.toMatch(anyName)
  await page.locator('main.compare').getByLabel(compareCopy.hideNames).uncheck()
  await go(scoresCopy.title)
  await expect(screen(page).getByLabel(compareCopy.hideNames)).not.toBeChecked()
  expect(await figures(page)).toEqual(kickoff)
})

test('it is there for the sample beside an own team, and prints the Summary', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL, { ...largeTeam(5), name: 'North' })
  await expect(names(page)).toHaveCount(5)
  await page.getByRole('link', { name: teamCopy.lookAtSample, exact: true }).click()
  await page.getByRole('navigation').getByRole('link', { name: scoresCopy.title }).click()
  await expect(names(page)).toHaveCount(10)
  await expect(page).toHaveURL(/#sample-scores$/)
  await page.emulateMedia({ media: 'print' })
  await expect(screen(page)).toBeHidden()
  await expect(page.locator('.sheet')).toBeVisible()
  await expect(page.locator('.sheet')).toContainText(sampleScenario.name)
})

test('a team without people says what to do', async ({ page, baseURL }) => {
  await open(page, baseURL, buildScenario([]))
  await expect(screen(page).getByRole('table')).toHaveCount(0)
  await expect(screen(page).getByRole('link')).not.toHaveCount(0)
})

/** A large team in which one person has a gap, so every kind of row is there. */
const withGap = (size: number) => {
  const team = largeTeam(size)
  return { ...team, results: team.results.slice(1) }
}

/** By how much the table is wider than the box it scrolls in, and the cells that are too narrow. The page's
    own width says nothing about either. */
const tooWide = (page: Page) =>
  screen(page)
    .getByRole('table')
    .evaluate((table) => {
      const box = table.parentElement as HTMLElement
      const narrow = [...table.querySelectorAll('th, td')].filter(
        (cell) => cell.scrollWidth > cell.clientWidth,
      )
      return {
        box: box.scrollWidth - box.clientWidth,
        cells: narrow.map((cell) => cell.textContent),
      }
    })

test('results too long for a laptop scroll sideways, and none runs into the next', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1024, height: 600 })
  const team = largeTeam(5)
  const [long, next] = team.measures
  await open(page, baseURL, {
    ...team,
    measures: [
      { ...long, baseline: 0, goal: 9_000_000 },
      { ...next, baseline: 0, goal: 9_000_000 },
      ...team.measures.slice(2),
    ],
    results: team.results.map((one) =>
      [long.id, next.id].includes(one.measureId) ? { ...one, value: 9_876_543 } : one,
    ),
  })
  await fontsReady(page)
  expect((await figures(page))[team.performers[0].name].slice(0, 4)).toEqual([
    '9,876,543',
    '109.7394',
    '9,876,543',
    '109.7394',
  ])
  const { box, cells } = await tooWide(page)
  expect(box).toBeGreaterThan(0)
  expect(cells).toEqual([])
  expect(await sideways(page)).toBe(0)
})

test('with three measures there is room for them, and the headings stay in view', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1008, height: 500 })
  const [tickets, ...others] = sampleScenario.measures
  await open(page, baseURL, {
    ...sampleScenario,
    measures: [{ ...tickets, baseline: 0, goal: 9_000_000 }, ...others],
    results: sampleScenario.results.map((one) =>
      one.measureId === tickets.id ? { ...one, value: 9_876_543 } : one,
    ),
  })
  await fontsReady(page)
  expect(await tooWide(page)).toEqual({ box: 0, cells: [] })
  await names(page).last().scrollIntoViewIfNeeded()
  const top = () =>
    screen(page)
      .locator('thead')
      .evaluate((head) => Math.round(head.getBoundingClientRect().top))
  await expect.poll(top).toBe(-1)
})

test('on a laptop thirty people and five measures fit, and nothing in use is under the headings', async ({
  page,
  baseURL,
}) => {
  // 1024 without the width of a scroll bar, which these browsers don't have.
  await page.setViewportSize({ width: 1008, height: 600 })
  await open(page, baseURL, withGap(30))
  await fontsReady(page)
  expect(await sideways(page)).toBe(0)
  expect(await tooWide(page)).toEqual({ box: 0, cells: [] })

  const people = screen(page).locator('.name-button')
  await people.last().focus()
  const inView = () =>
    page.evaluate(() => {
      const used = document.activeElement?.getBoundingClientRect() as DOMRect
      const head = document.querySelector('.score-table thead')?.getBoundingClientRect() as DOMRect
      return head.top >= -1 && used.top >= head.bottom && used.bottom <= innerHeight
    })
  for (let i = 28; i > 0; i--) {
    await page.keyboard.press('Shift+Tab')
    if (i % 4 === 0) await expect.poll(inView, `person ${i}`).toBe(true)
  }
  await expect(people.first()).toBeFocused()
})

test('on a phone the name stays beside the figures', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 375, height: 700 })
  await open(page, baseURL, withGap(5))
  await fontsReady(page)
  /** The names are in view, and the heading is to the right of them. */
  const besideNames = async (heading: Locator) => {
    const room = async () => {
      const [name, button] = [await names(page).first().boundingBox(), await heading.boundingBox()]
      return name && button && name.x >= 0 ? button.x - name.x - name.width : Number.NaN
    }
    await expect.poll(room).toBeGreaterThanOrEqual(-1)
  }
  const last = headingOf(page, `Score on ${largeTeam(1).measures[4].name}`)
  await headingOf(page, 'Person').focus()
  // Two headings for each measure, in the order they are seen in.
  for (let i = 0; i < 10; i++) await page.keyboard.press('Tab')
  await expect(last).toBeFocused()
  await expect(last).toBeInViewport({ ratio: 1 })
  await besideNames(last)
  for (let i = 0; i < 9; i++) await page.keyboard.press('Shift+Tab')
  const first = headingOf(page, `Result on ${largeTeam(1).measures[0].name}`)
  await expect(first).toBeFocused()
  await besideNames(first)
})

for (const width of [375, 360]) {
  test(`at ${width} pixels wide the links between an own team’s screens are on one line`, async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width, height: 700 })
    await open(page, baseURL, withGap(5))
    await fontsReady(page)
    const tops = await page
      .getByRole('navigation')
      .getByRole('link')
      .evaluateAll((links) => links.map((link) => link.getBoundingClientRect().top))
    expect(tops).toHaveLength(6)
    expect(new Set(tops).size).toBe(1)
  })
}

for (const width of [1280, 375, 320]) {
  test(`at ${width} pixels wide nothing is wrong or off the side`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 812 })
    await open(page, baseURL, withGap(5))
    await fontsReady(page)
    await screen(page).locator('.name-button').first().click()
    await expect(screen(page).locator('.mark')).toHaveCount(1)
    expect(await accessibilityProblems(page)).toEqual([])
    expect(await sideways(page)).toBe(0)
    await enlarge(page)
    expect(await sideways(page), 'with large text').toBe(0)
  })
}
