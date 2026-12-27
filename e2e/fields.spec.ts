// The fields every edit screen is made of, tried on the Measures screen: what they keep, when they say
// that something is wrong, and adding and removing a row.
import { expect, type Page, test } from '@playwright/test'
import { navCopy } from '../src/copy/app.ts'
import { fieldError } from '../src/copy/fields.ts'
import { measuresCopy } from '../src/copy/measures.ts'
import { teamCopy } from '../src/copy/team.ts'
import { sampleScenario } from '../src/data/sampleScenario.ts'
import type { Problem } from '../src/logic/validate.ts'
import { TEAM_KEY } from '../src/store/saved.ts'
import type { Scenario } from '../src/types.ts'
import {
  accessibilityProblems,
  enlarge,
  fontsReady,
  placeScenario,
  sideways,
  typeInCell,
} from './helpers.ts'

const [tickets, solved, rating] = sampleScenario.measures

const open = async (page: Page, baseURL: string | undefined) => {
  await placeScenario(page, baseURL as string, TEAM_KEY, sampleScenario)
  await page.goto('./#measures')
}
const stored = async (page: Page): Promise<Scenario> =>
  JSON.parse((await page.evaluate((key) => localStorage.getItem(key), TEAM_KEY)) ?? '')
const row = (page: Page, name: string) => page.getByRole('group', { name, exact: true })
const field = (page: Page, measure: string, label: string) =>
  row(page, measure).getByLabel(label, { exact: true })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const remove = (page: Page, name: string) => button(page, `${measuresCopy.remove} ${name}`)
const state = (page: Page) => page.getByRole('region', { name: teamCopy.label }).getByRole('status')
/** The words beside a field for one kind of problem. */
const words = (code: Problem['code']) => fieldError([{ code, field: 'name' }], 'name') as string

test('a field keeps what was typed until it is a number, and says what is wrong', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  const goal = field(page, tickets.name, measuresCopy.goal)
  await goal.fill('abc')
  // Not before it is left: half a number isn't an error.
  await expect(goal).not.toHaveAttribute('aria-invalid')
  await expect(state(page)).toContainText(teamCopy.notYet)
  await goal.press('Tab')
  await expect(goal).toHaveValue('abc')
  await expect(goal).toHaveAttribute('aria-invalid', 'true')
  await expect(goal).toHaveAccessibleDescription(words('notANumber'))
  expect((await stored(page)).measures[0].goal).toBe(tickets.goal)

  // Put right, it goes at once.
  await goal.fill('13')
  await expect(goal).not.toHaveAttribute('aria-invalid')
  await expect(goal).toHaveAccessibleDescription('')
  await goal.pressSequentially('0.50')
  await expect(goal).toHaveValue('130.50')
  await expect(state(page)).toHaveText(teamCopy.saved)
  // Left, it is written as everywhere else.
  await goal.press('Tab')
  await expect(goal).toHaveValue('130.5')
  expect((await stored(page)).measures[0].goal).toBe(130.5)

  await goal.fill('')
  await goal.press('Tab')
  await expect(goal).toHaveAccessibleDescription(words('notANumber'))
  // The screen can be left meanwhile. The field still says what it needs.
  await page.getByRole('link', { name: navCopy.screens.people, exact: true }).click()
  await page.getByRole('link', { name: navCopy.screens.measures, exact: true }).click()
  await expect(goal).toHaveValue('')
  await expect(goal).toHaveAccessibleDescription(words('notANumber'))
})

test('a number is never rounded, and one that can’t be used stays as it was typed', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  await typeInCell(row(page, solved.name), measuresCopy.weight, '30.0')
  await expect(field(page, solved.name, measuresCopy.weight)).toHaveValue('30%')
  await expect(state(page)).toHaveText(teamCopy.saved)
  for (const [label, text, code] of [
    [measuresCopy.weight, '30.05', 'weight'],
    [measuresCopy.weight, '-1', 'weight'],
    [measuresCopy.cap, '99.99999', 'measureCap'],
    [measuresCopy.cap, '120.00001', 'decimals'],
    [measuresCopy.periods, '1.5', 'periods'],
    [measuresCopy.goal, '80.1234567890123456', 'notANumber'],
    [measuresCopy.goal, '60', 'goalIsBaseline'],
  ] as const) {
    const typed = field(page, solved.name, label)
    const before = await typed.inputValue()
    await typeInCell(row(page, solved.name), label, text)
    await expect(typed).toHaveValue(text)
    await expect(typed).toHaveAccessibleDescription(words(code))
    await expect(state(page)).toContainText(teamCopy.notYet)
    await typeInCell(row(page, solved.name), label, before)
    await expect(typed).toHaveValue(before)
    await expect(state(page)).toHaveText(teamCopy.saved)
  }
})

test('a % sign, a dollar sign and commas are read, and a blank is allowed where it means something', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  await typeInCell(row(page, solved.name), measuresCopy.goal, '85%')
  await typeInCell(row(page, tickets.name), measuresCopy.goal, '1,250')
  await typeInCell(row(page, tickets.name), measuresCopy.periods, '4')
  await expect(state(page)).toHaveText(teamCopy.saved)
  let [first, second] = (await stored(page)).measures
  expect([first.goal, first.baselinePeriods, second.goal]).toEqual([1250, 4, 85])
  await expect(field(page, solved.name, measuresCopy.goal)).toHaveValue('85')
  await typeInCell(row(page, tickets.name), measuresCopy.periods, '')
  await expect(state(page)).toHaveText(teamCopy.saved)
  ;[first, second] = (await stored(page)).measures
  expect(first.baselinePeriods).toBeNull()
})

test('a number that can’t be used is still as it was typed after a look at another screen', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  await typeInCell(row(page, solved.name), measuresCopy.weight, '16.67')
  await page.getByRole('link', { name: navCopy.screens.people, exact: true }).click()
  await page.getByRole('link', { name: navCopy.screens.measures, exact: true }).click()
  const typed = field(page, solved.name, measuresCopy.weight)
  await expect(typed).toHaveValue('16.67%')
  await expect(typed).toHaveAccessibleDescription(words('weight'))
})

test('a % sign counts before the unit is typed, and stays readable after', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  const unit = field(page, solved.name, measuresCopy.unit)
  await unit.fill('')
  const baseline = field(page, solved.name, measuresCopy.baseline)
  await baseline.fill('62%')
  await expect(state(page)).toHaveText(teamCopy.saved)
  await unit.fill('%')
  await expect(baseline).toHaveValue('62')
  expect((await stored(page)).measures[1].baseline).toBe(62)
})

test('a field follows what another tab saved', async ({ page, context, baseURL }) => {
  await open(page, baseURL)
  const other = await context.newPage()
  await other.goto('./#measures')
  await typeInCell(row(page, rating.name), measuresCopy.goal, '4.70')
  const there = field(other, rating.name, measuresCopy.goal)
  await expect(there).toHaveValue('4.7')
  await typeInCell(row(other, rating.name), measuresCopy.goal, '4.8')
  await expect(field(page, rating.name, measuresCopy.goal)).toHaveValue('4.8')
})

test('a row is added and removed by keyboard, and the focus always has a place', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  const add = button(page, measuresCopy.add)
  await add.press('Enter')
  const name = field(page, measuresCopy.unnamed, measuresCopy.name)
  await expect(name).toBeFocused()
  await expect(name).toHaveAccessibleDescription(words('noName'))
  await page.keyboard.type('Calls taken')
  await page.keyboard.press('Tab')
  await expect(field(page, 'Calls taken', measuresCopy.unit)).toBeFocused()
  await page.keyboard.type('calls')
  await page.keyboard.press('Tab')
  await page.keyboard.type('10')
  await page.keyboard.press('Tab')
  await page.keyboard.type('40')
  await page.keyboard.press('Tab')
  // It has no weight yet, so nothing else has to change.
  await expect(state(page)).toHaveText(teamCopy.saved)
  expect((await stored(page)).measures).toHaveLength(4)

  const asked = page.getByRole('dialog')
  const leave = remove(page, rating.name)
  await leave.press('Enter')
  const question = measuresCopy.askRemove(rating, 10)
  await expect(asked).toHaveAccessibleName(question.title)
  await expect(asked).toHaveAccessibleDescription(question.text)
  await page.keyboard.press('Escape')
  await expect(leave).toBeFocused()
  await expect(row(page, rating.name)).toBeVisible()

  await leave.press('Enter')
  await button(page, question.yes).press('Enter')
  await expect(asked).toHaveCount(0)
  await expect(row(page, rating.name)).toHaveCount(0)
  await expect(add).toBeFocused()
  await typeInCell(row(page, solved.name), measuresCopy.weight, '60')
  await expect(state(page)).toHaveText(teamCopy.saved)
  const { measures, results } = await stored(page)
  expect(measures.map((one) => one.name)).toEqual([tickets.name, solved.name, 'Calls taken'])
  expect(results.filter(({ measureId }) => measureId === rating.id)).toEqual([])
  expect(results).toHaveLength(20)
})

test('a question can be asked again the moment it is answered', async ({ page, baseURL }) => {
  await open(page, baseURL)
  const asked = page.getByRole('dialog')
  const leave = remove(page, rating.name)
  // Escape, and Enter on the button that keeps it.
  for (const no of ['Escape', 'Enter']) {
    for (let time = 0; time < 3; time++) {
      await leave.press('Enter')
      await expect(asked).toBeVisible()
      // The second press comes before the browser says that the window has closed.
      await Promise.all([page.keyboard.press(no), page.keyboard.press('Enter')])
      await expect(asked).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(asked).toHaveCount(0)
    }
  }
  // None of those answers was a yes.
  await expect(row(page, rating.name)).toBeVisible()
  await leave.press('Enter')
  // Closed by the browser alone, which nobody can do with a key or a click. Then the app knows it only from
  // the `close` event, a moment after the window is hidden, so wait until it is out of the page.
  await asked.evaluate((dialog: HTMLDialogElement) => dialog.close())
  await expect(page.locator('dialog')).toHaveCount(0)
  await leave.press('Enter')
  await expect(asked).toBeVisible()
})

test('a measure that a plan pays on stays, and the way to the plans is offered', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  const leave = remove(page, tickets.name)
  await leave.press('Enter')
  const refusal = measuresCopy.inUse(tickets, [])
  const asked = page.getByRole('dialog')
  await expect(asked).toHaveAccessibleName(refusal.title)
  await expect(asked).toContainText('Plan A')
  await button(page, refusal.no).press('Enter')
  await expect(leave).toBeFocused()
  await leave.press('Enter')
  await button(page, refusal.yes).press('Enter')
  await expect(page.getByRole('heading', { name: navCopy.screens.plans })).toBeFocused()
  expect((await stored(page)).measures).toHaveLength(3)
})

for (const width of [1280, 375, 320]) {
  test(`with errors showing at ${width} pixels wide, nothing is wrong or off the side`, async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width, height: 812 })
    await open(page, baseURL)
    await fontsReady(page)
    await typeInCell(row(page, tickets.name), measuresCopy.goal, 'abc')
    await typeInCell(row(page, tickets.name), measuresCopy.weight, '200')
    await typeInCell(row(page, solved.name), measuresCopy.cap, '1')
    await typeInCell(row(page, solved.name), measuresCopy.periods, '0')
    // Its row is called by the new name at once.
    await field(page, rating.name, measuresCopy.name).fill('bonus_opportunity')
    await page.keyboard.press('Tab')
    await button(page, measuresCopy.add).click()
    await expect(page.locator('[aria-invalid]')).toHaveCount(8)
    expect(await accessibilityProblems(page)).toEqual([])
    expect(await sideways(page)).toBe(0)
    await enlarge(page)
    expect(await sideways(page), 'with large text').toBe(0)
  })
}
