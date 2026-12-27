// The Measures screen: a team's measures typed in, what the screen says about them, and the checklist.
// How a single field behaves is in fields.spec.ts.
import { expect, type Page, test } from '@playwright/test'
import { footerCopy, navCopy } from '../src/copy/app.ts'
import { fieldError } from '../src/copy/fields.ts'
import { measuresCopy } from '../src/copy/measures.ts'
import { sourcesCopy } from '../src/copy/sources.ts'
import { teamCopy } from '../src/copy/team.ts'
import { termCopy } from '../src/copy/terms.ts'
import { problemText } from '../src/copy/validate.ts'
import { sampleScenario } from '../src/data/sampleScenario.ts'
import { TEAM_KEY } from '../src/store/saved.ts'
import type { Measure, Scenario } from '../src/types.ts'
import {
  accessibilityProblems,
  enlarge,
  fontsReady,
  placeScenario,
  readPayouts,
  sideways,
  typeInCell,
} from './helpers.ts'

const [tickets, solved, rating] = sampleScenario.measures

const open = async (page: Page, baseURL: string | undefined, team: Scenario = sampleScenario) => {
  await placeScenario(page, baseURL as string, TEAM_KEY, team)
  await page.goto('./#measures')
}
const stored = (page: Page) => page.evaluate((key) => localStorage.getItem(key), TEAM_KEY)
const measuresOf = async (page: Page): Promise<Measure[]> =>
  JSON.parse((await stored(page)) ?? '').measures
const row = (page: Page, name: string) => page.getByRole('group', { name, exact: true })
const facts = (page: Page, name: string) => row(page, name).locator('.facts p')
const total = (page: Page) => page.locator('.total')
/** Apart from the line that is always there, which leads to the sources. */
const notes = (page: Page) => page.locator('.measures > .notice:not(:has(a))')
const state = (page: Page) => page.getByRole('region', { name: teamCopy.label }).getByRole('status')

/** Types a measure's every field in a new or renamed row, by keyboard alone, from the focused name on. */
async function typeMeasure(page: Page, measure: Measure) {
  const { name, unit, baseline, goal, weightTenths, cap } = measure
  const cells = [name, unit, baseline, goal, `${weightTenths / 10}%`, cap]
  for (const cell of cells) {
    // Tab selects what is in a field, so typing replaces it.
    await page.keyboard.type(String(cell))
    await page.keyboard.press('Tab')
  }
  if (measure.countsVolume) await page.keyboard.press('Space')
  await page.keyboard.press('Tab')
  await page.keyboard.type(measure.baselineSource)
  await page.keyboard.press('Tab')
  if (measure.baselinePeriods !== null) await page.keyboard.type(String(measure.baselinePeriods))
}

test('the sample’s three measures are typed in by keyboard, from one row that is left', async ({
  page,
  baseURL,
}) => {
  // What is left has nothing of the sample's in it, and Plan A still pays on it.
  const left: Measure = {
    ...tickets,
    name: 'Something else',
    unit: '',
    baseline: 1,
    goal: 2,
    cap: 100,
    weightTenths: 1000,
    countsVolume: false,
    baselineSource: '',
  }
  const results = sampleScenario.results.filter(({ measureId }) => measureId === left.id)
  await open(page, baseURL, { ...sampleScenario, measures: [left], results })
  const wanted = sampleScenario.measures.map((measure, i) => ({
    ...measure,
    baselineSource: 'The two quarters before',
    baselinePeriods: i + 1,
  }))

  await row(page, left.name).getByLabel(measuresCopy.name, { exact: true }).focus()
  await page.keyboard.press('ControlOrMeta+a')
  await typeMeasure(page, wanted[0])
  for (const measure of wanted.slice(1)) {
    await page.getByRole('button', { name: measuresCopy.add, exact: true }).press('Enter')
    await typeMeasure(page, measure)
  }
  await page.keyboard.press('Tab')
  await expect(state(page)).toHaveText(teamCopy.saved)
  const typed = await measuresOf(page)
  expect(typed.map((measure) => ({ ...measure, id: '' }))).toEqual(
    wanted.map((measure) => ({ ...measure, id: '' })),
  )
  expect(typed[0].id).toBe(left.id)
  await expect(facts(page, solved.name)).toContainText([
    measuresCopy.direction(solved),
    measuresCopy.noResults,
  ])
})

test('the first measure starts in the top half of a small laptop, and nothing about the scoring is lost', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1366, height: 650 })
  await open(page, baseURL)
  await fontsReady(page)
  expect((await page.locator('.measure').first().boundingBox())?.y).toBeLessThan(325)
  const explained = page.locator('.intro .term')
  await expect(explained).toHaveText(['baseline', 'goal', 'cap'])
  await explained.first().click()
  await expect(page.locator('.explanation:popover-open')).toHaveText(termCopy.baseline)
  await expect(page.getByText(measuresCopy.choice).getByRole('link')).toHaveAttribute(
    'href',
    '#sources',
  )
})

test('weights that total 90% aren’t saved, and the total is named', async ({ page, baseURL }) => {
  await open(page, baseURL)
  await expect(total(page)).toHaveText('The weights total 100%. ')
  const before = await stored(page)
  await typeInCell(row(page, tickets.name), measuresCopy.weight, '30')
  await expect(total(page)).toHaveText('The weights total 90%. 10% is missing.')
  await expect(state(page)).toHaveText(
    `${teamCopy.notYet} ${problemText({ code: 'weightTotal', field: 'weight', totalTenths: 900 })}`,
  )
  expect(await stored(page)).toBe(before)

  await typeInCell(row(page, solved.name), measuresCopy.weight, '45.5')
  await expect(total(page)).toHaveText('The weights total 105.5%. That is 5.5% too much.')
  await typeInCell(row(page, solved.name), measuresCopy.weight, 'x')
  await expect(total(page)).toHaveText(measuresCopy.noTotal)
  // One that can't be used has its error, and no note that writes it another way.
  await typeInCell(row(page, solved.name), measuresCopy.weight, '3.33')
  await expect(total(page)).toHaveText(measuresCopy.noTotal)
  await expect(notes(page)).toHaveCount(0)
  await typeInCell(row(page, solved.name), measuresCopy.weight, '40')
  await expect(total(page)).toHaveText('The weights total 100%. ')
  await expect(state(page)).toHaveText(teamCopy.saved)
  expect((await measuresOf(page)).map(({ weightTenths }) => weightTenths)).toEqual([300, 400, 300])
})

test('a goal equal to the baseline is marked at that measure alone', async ({ page, baseURL }) => {
  await open(page, baseURL)
  await typeInCell(row(page, solved.name), measuresCopy.goal, '60')
  const marked = page.locator('[aria-invalid]')
  await expect(marked).toHaveCount(1)
  const goal = row(page, solved.name).getByLabel(measuresCopy.goal, { exact: true })
  await expect(goal).toHaveAttribute('aria-invalid', 'true')
  await expect(goal).toHaveAccessibleDescription(
    fieldError([{ code: 'goalIsBaseline', field: 'goal' }], 'goal') as string,
  )
  // Neither way is better, so neither is claimed, and nobody is said to be short of it.
  await expect(facts(page, solved.name)).toHaveText([
    'Results of 10 people, still the sample’s: lowest 58, middle 72.5, highest 85.',
  ])
  await expect(state(page)).toContainText(teamCopy.notYet)
})

test('a measure where lower is better says so, and scores right on Compare', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  await expect(facts(page, rating.name)).toHaveText([
    'Higher is better, because the goal is above the baseline: 4 scores 0 and 4.6 scores 100.',
    'Results of 10 people, still the sample’s: lowest 3.9, middle 4.35, highest 4.8. Of those, 1 is below the baseline and scores 0.',
  ])
  await typeInCell(row(page, rating.name), measuresCopy.baseline, '4.5')
  await typeInCell(row(page, rating.name), measuresCopy.goal, '4')
  await expect(facts(page, rating.name)).toHaveText([
    'Lower is better, because the goal is below the baseline: 4.5 scores 0 and 4 scores 100.',
    'Results of 10 people, still the sample’s: lowest 3.9, middle 4.35, highest 4.8. Of those, 3 are above the baseline and score 0.',
  ])
  await expect(state(page)).toHaveText(teamCopy.saved)

  await page.getByRole('link', { name: navCopy.screens.compare, exact: true }).click()
  const payouts = await readPayouts(page)
  const [, score, , pay] = payouts.find(([name]) => name === 'Tom Walsh') ?? []
  // By hand. Tickets: 130 is 125 points, capped at 120. Solved: 62 is 10. Rating: (4.5 − 4.1) ÷ (4.5 − 4)
  // is 80. 120 × 40% + 10 × 30% + 80 × 30% = 75, and 75% of $500 is $375.
  expect([score, pay]).toEqual(['75', '$375.00'])
  await page.getByRole('button', { name: 'Eva Lind', exact: true }).click()
  await expect(page.locator('.working .sum').nth(2)).toContainText(
    '(4.5 − 4.8) ÷ (4.5 − 4) × 100 = −60, above the baseline, so 0',
  )
})

test('too many measures, too few, and a small weight get a note, and are saved all the same', async ({
  page,
  baseURL,
}) => {
  const more = ['A', 'B'].map((name) => ({ ...rating, id: name, name, weightTenths: 0 }))
  const five = { ...sampleScenario, measures: [...sampleScenario.measures, ...more] }
  await open(page, baseURL, five)
  await expect(notes(page)).toHaveCount(0)
  await page.getByRole('button', { name: measuresCopy.add, exact: true }).click()
  await typeInCell(page.locator('.measure').last(), measuresCopy.name, 'C')
  await typeInCell(row(page, 'C'), measuresCopy.baseline, '1')
  await typeInCell(row(page, 'C'), measuresCopy.goal, '2')
  await typeInCell(row(page, 'C'), measuresCopy.weight, '9.9')
  await typeInCell(row(page, tickets.name), measuresCopy.weight, '30.1')
  await expect(notes(page)).toHaveText([
    'This tool suggests 2 to 5 measures. That is its own convention, not science. This team has 6.',
    'This tool suggests a weight of 10% or more, or 0%. That is its own convention, not science. C has 9.9%.',
  ])
  await expect(state(page)).toHaveText(teamCopy.saved)
  expect(await measuresOf(page)).toHaveLength(6)

  for (const name of ['A', 'B', 'C', solved.name, rating.name]) {
    await page.getByRole('button', { name: `${measuresCopy.remove} ${name}`, exact: true }).click()
    await page.getByRole('button', { name: measuresCopy.askRemove(rating, 0).yes }).click()
    await expect(row(page, name)).toHaveCount(0)
  }
  await typeInCell(row(page, tickets.name), measuresCopy.weight, '100')
  await expect(notes(page)).toHaveText([/This team has 1\.$/])
  await expect(state(page)).toHaveText(teamCopy.saved)
})

test('the checklist asks its questions with their sources, and stores nothing', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  const before = await stored(page)
  const list = page.locator('main section').filter({
    has: page.getByRole('heading', { name: sourcesCopy.checklist }),
  })
  const { checklist } = sourcesCopy.points
  await expect(list.locator('h4')).toHaveText(checklist.map(({ title }) => title))
  await expect(list.locator('.point > p')).toHaveText(checklist.map(({ text }) => text))
  for (const point of await list.locator('.point').all()) {
    await expect(point.getByRole('link').first()).toHaveAttribute('href', /^https:/)
  }
  await expect(list.locator('input, textarea, select, button')).toHaveCount(0)
  await page.getByRole('link', { name: sourcesCopy.title, exact: true }).first().click()
  await expect(page.getByRole('heading', { name: sourcesCopy.title })).toBeFocused()
  expect(await stored(page)).toBe(before)
})

for (const width of [1280, 375, 320]) {
  test(`with notes and errors showing at ${width} pixels wide, nothing is wrong or off the side`, async ({
    page,
    baseURL,
  }) => {
    const long = 'Bewertungsdurchschnittswerte'
    const measures = [...'abcde'].map((id) => ({
      ...rating,
      id,
      name: id + long,
      weightTenths: 50,
    }))
    await page.setViewportSize({ width, height: 812 })
    await open(page, baseURL, {
      ...sampleScenario,
      measures: [{ ...tickets, weightTenths: 750 }, ...measures],
      results: sampleScenario.results.filter(({ measureId }) => measureId === tickets.id),
    })
    await fontsReady(page)
    await typeInCell(row(page, tickets.name), measuresCopy.goal, '80')
    await typeInCell(row(page, tickets.name), measuresCopy.weight, '99.9')
    await expect(notes(page)).toHaveCount(2)
    await expect(page.locator('[aria-invalid]')).toHaveCount(1)
    expect(await accessibilityProblems(page)).toEqual([])
    expect(await sideways(page)).toBe(0)
    await enlarge(page)
    expect(await sideways(page), 'with large text').toBe(0)
  })
}

test('a click right after typing works, though leaving the field adds a line above', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  const rows = page.locator('.measure')
  const goal = row(page, rating.name).getByLabel(measuresCopy.goal)
  // Without Tab, so the click is what would leave the field.
  await goal.fill('abc')
  await page.getByRole('button', { name: measuresCopy.add, exact: true }).click()
  await expect(rows).toHaveCount(4)
  await expect(rows.last().getByLabel(measuresCopy.name)).toBeFocused()

  await goal.fill('4.6')
  await goal.press('Tab')
  await goal.fill('abc')
  await rows.last().getByLabel(measuresCopy.countsVolume).click()
  await expect(rows.last().getByLabel(measuresCopy.countsVolume)).toBeChecked()

  await goal.fill('4.6')
  await goal.press('Tab')
  await goal.fill('abc')
  await page.getByRole('link', { name: footerCopy.back, exact: true }).click()
  await expect(page.locator('main.compare')).toBeVisible()
})
