// The Plans screen: describing a plan of each kind, picking the two that are compared, and what that
// gives on Compare.
import { expect, type Page, test } from '@playwright/test'
import { navCopy } from '../src/copy/app.ts'
import { compareCopy } from '../src/copy/compare.ts'
import { fieldError } from '../src/copy/fields.ts'
import { measuresCopy } from '../src/copy/measures.ts'
import { plansCopy } from '../src/copy/plans.ts'
import { teamCopy } from '../src/copy/team.ts'
import { termCopy } from '../src/copy/terms.ts'
import { sampleScenario } from '../src/data/sampleScenario.ts'
import type { Problem } from '../src/logic/validate.ts'
import { TEAM_KEY } from '../src/store/saved.ts'
import type { ActualPlan, Scenario } from '../src/types.ts'
import {
  accessibilityProblems,
  enlarge,
  fontsReady,
  placeScenario,
  readCosts,
  readPayouts,
  sideways,
  typeInCell,
} from './helpers.ts'

const [planA, planB] = sampleScenario.plans
const paid: ActualPlan = {
  id: 'paid',
  name: 'Last year',
  type: 'actual',
  payoutsCents: Object.fromEntries(
    sampleScenario.performers.map(({ id }, i) => [id, i === 9 ? null : i * 10_050]),
  ),
}
const withPaid: Scenario = { ...sampleScenario, plans: [planA, planB, paid] }

const open = async (page: Page, baseURL: string | undefined, scenario = sampleScenario) => {
  await placeScenario(page, baseURL as string, TEAM_KEY, scenario)
  await page.goto('./#plans')
}
const stored = async (page: Page): Promise<Scenario> =>
  JSON.parse((await page.evaluate((key) => localStorage.getItem(key), TEAM_KEY)) ?? '')
const row = (page: Page, name: string) => page.getByRole('group', { name, exact: true })
const field = (page: Page, plan: string, label: string) =>
  row(page, plan).getByLabel(label, { exact: true })
const sentence = (page: Page, plan: string) => row(page, plan).locator('.rule')
const menu = (page: Page, place: 0 | 1) =>
  page.getByLabel(plansCopy.compared[place], { exact: true })
const chosen = (page: Page, place: 0 | 1) => menu(page, place).locator('option:checked')
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const remove = (page: Page, name: string) => button(page, `${plansCopy.remove} ${name}`)
/** Opens a screen and waits until it shows. */
async function goTo(page: Page, screen: keyof typeof navCopy.screens) {
  const link = page.getByRole('link', { name: navCopy.screens[screen], exact: true })
  await link.click()
  await expect(link).toHaveAttribute('aria-current', 'page')
}
const question = (page: Page) => page.getByRole('dialog')
const state = (page: Page) => page.getByRole('region', { name: teamCopy.label }).getByRole('status')
/** The words beside a field for one kind of problem. */
const words = (code: Problem['code']) => fieldError([{ code, field: 'name' }], 'name') as string

test('the sample’s two plans can be built from nothing, by keyboard, and pay the same', async ({
  page,
  baseURL,
}) => {
  await page.goto('./')
  const payouts = await readPayouts(page)
  const costs = await readCosts(page)
  expect(costs.map((cells) => cells.slice(1))).toEqual([
    ['$2,500.00', '$5,000.00', '$5,000.00'],
    ['$2,652.50', '$5,000.00', '$6,000.00'],
  ])

  await open(page, baseURL)
  // Their names are free again once the first two are called something else.
  await field(page, planA.name, plansCopy.name).fill('Old A')
  await field(page, planB.name, plansCopy.name).fill('Old B')

  await button(page, plansCopy.add.threshold).press('Enter')
  const name = field(page, plansCopy.unnamed, plansCopy.name)
  await expect(name).toBeFocused()
  await expect(name).toHaveAccessibleDescription(words('noName'))
  await expect(field(page, plansCopy.unnamed, plansCopy.measure)).toHaveAccessibleDescription(
    words('noMeasure'),
  )
  await expect(state(page)).toContainText(teamCopy.notYet)
  await page.keyboard.type(planA.name)
  await expect(sentence(page, planA.name)).toHaveText('')
  await page.keyboard.press('Tab')
  await expect(field(page, planA.name, plansCopy.measure)).toBeFocused()
  await field(page, planA.name, plansCopy.measure).selectOption('Tickets closed')
  await page.keyboard.press('Tab')
  await page.keyboard.type('110')
  await page.keyboard.press('Tab')
  await page.keyboard.type('$500.00')
  await page.keyboard.press('Tab')
  await expect(remove(page, planA.name)).toBeFocused()
  await expect(field(page, planA.name, plansCopy.payout)).toHaveValue('$500')
  await expect(sentence(page, planA.name)).toHaveText(
    'Plan A pays $500 when Tickets closed is 110 or more, and nothing below that.',
  )
  await expect(state(page)).toHaveText(teamCopy.saved)

  await button(page, plansCopy.add.scorecard).press('Enter')
  await page.keyboard.type(planB.name)
  // A new one has no minimum.
  await expect(field(page, planB.name, plansCopy.minimum)).toHaveValue('')
  await expect(sentence(page, planB.name)).toHaveText(
    'Plan B pays the total score as a percentage of $500, up to a 120% cap.',
  )
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await page.keyboard.type('50')
  await page.keyboard.press('Tab')
  await expect(sentence(page, planB.name)).toHaveText(/and nothing below a minimum of 50\.$/)

  await menu(page, 0).selectOption(planA.name)
  await menu(page, 1).selectOption(planB.name)
  for (const old of ['Old A', 'Old B']) {
    await remove(page, old).press('Enter')
    await button(page, plansCopy.askRemove(planA, 0).yes).press('Enter')
    await expect(row(page, old)).toHaveCount(0)
    await expect(button(page, plansCopy.add.threshold)).toBeFocused()
  }
  await expect(state(page)).toHaveText(teamCopy.saved)
  const { plans } = await stored(page)
  expect(plans.map(({ id: _, ...plan }) => plan)).toEqual(
    sampleScenario.plans.map(({ id: _, ...plan }) => plan),
  )

  await goTo(page, 'compare')
  expect(await readPayouts(page)).toEqual(payouts)
  expect(await readCosts(page)).toEqual(costs)
})

test('without its minimum, the sample’s Plan B costs $3,145.00', async ({ page, baseURL }) => {
  await open(page, baseURL)
  await typeInCell(row(page, planB.name), plansCopy.minimum, '')
  await expect(state(page)).toHaveText(teamCopy.saved)
  expect((await stored(page)).plans[1]).toEqual({ ...planB, minScore: null })
  await goTo(page, 'compare')
  expect((await readCosts(page)).map(([plan, cost]) => [plan, cost])).toEqual([
    ['Plan A', '$2,500.00'],
    ['Plan B', '$3,145.00'],
  ])
  await expect(page.locator('.result strong')).toHaveText(['5 people gain', '5 people lose'])
})

test('a minimum above the cap is marked in place and not saved', async ({ page, baseURL }) => {
  await open(page, baseURL)
  const minimum = field(page, planB.name, plansCopy.minimum)
  await typeInCell(row(page, planB.name), plansCopy.minimum, '121')
  await expect(minimum).toHaveAttribute('aria-invalid', 'true')
  await expect(minimum).toHaveAccessibleDescription(words('minimumAboveCap'))
  await expect(state(page)).toContainText(teamCopy.notYet)
  expect((await stored(page)).plans).toEqual(sampleScenario.plans)
  // Putting the cap right is as good.
  await typeInCell(row(page, planB.name), plansCopy.cap, '150%')
  await expect(minimum).not.toHaveAttribute('aria-invalid')
  await expect(state(page)).toHaveText(teamCopy.saved)
  expect((await stored(page)).plans[1]).toEqual({ ...planB, capPercent: 150, minScore: 121 })
})

test('any two kinds of plan can be compared, in both orders', async ({ page, baseURL }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await open(page, baseURL, withPaid)
  const names = withPaid.plans.map(({ name }) => name)
  for (const first of names) {
    for (const second of names.filter((name) => name !== first)) {
      await menu(page, 0).selectOption(first)
      await menu(page, 1).selectOption(second)
      await expect(chosen(page, 0)).toHaveText(first)
      await expect(chosen(page, 1)).toHaveText(second)
      await expect(state(page)).toHaveText(teamCopy.saved)
      await goTo(page, 'compare')
      await expect(page.getByRole('note')).toHaveText(compareCopy.notice)
      expect((await readCosts(page)).map(([plan]) => plan)).toEqual([first, second])
      // Everyone and the total. Noor Hassan has no actual payout, and is left out of a pair with that.
      const isPaid = first === paid.name || second === paid.name
      expect(await readPayouts(page)).toHaveLength(isPaid ? 10 : 11)
      await expect(page.locator('main.compare')).not.toContainText(/undefined|NaN/)
      await goTo(page, 'plans')
    }
  }
  expect(errors).toEqual([])
})

test('choosing the plan of the other menu swaps the two', async ({ page, baseURL }) => {
  await open(page, baseURL, withPaid)
  await expect(chosen(page, 0)).toHaveText(planA.name)
  await menu(page, 0).selectOption(planB.name)
  await expect(chosen(page, 0)).toHaveText(planB.name)
  await expect(chosen(page, 1)).toHaveText(planA.name)
  await menu(page, 0).selectOption(planA.name)
  await expect(chosen(page, 1)).toHaveText(planB.name)
  await menu(page, 1).selectOption(paid.name)
  await expect(state(page)).toHaveText(teamCopy.saved)
  expect((await stored(page)).comparePlanIds).toEqual([planA.id, paid.id])
  // A new name is in the menus at once.
  await field(page, paid.name, plansCopy.name).fill('Paid in Q3')
  await expect(chosen(page, 1)).toHaveText('Paid in Q3')
})

test('arrow keys that pass over the other plan leave it where it was', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL, withPaid)
  await menu(page, 0).focus()
  await page.keyboard.press('ArrowDown')
  await expect(chosen(page, 0)).toHaveText(planB.name)
  await expect(chosen(page, 1)).toHaveText(planA.name)
  await page.keyboard.press('ArrowDown')
  await expect(chosen(page, 0)).toHaveText(paid.name)
  await expect(chosen(page, 1)).toHaveText(planB.name)
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('ArrowUp')
  await expect(chosen(page, 0)).toHaveText(planA.name)
  await expect(chosen(page, 1)).toHaveText(planB.name)
  // In the other menu, a choice counts from what is there by then.
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Tab')
  await page.keyboard.press('ArrowDown')
  await expect(chosen(page, 1)).toHaveText(planB.name)
  await expect(chosen(page, 0)).toHaveText(planA.name)
  await page.keyboard.press('ArrowDown')
  await expect(chosen(page, 1)).toHaveText(paid.name)
  await expect(chosen(page, 0)).toHaveText(planB.name)
})

test('the sentence never states what nobody typed', async ({ page, baseURL }) => {
  await open(page, baseURL)
  for (const payout of ['499.999', '4.125', '-500']) {
    await typeInCell(row(page, planA.name), plansCopy.payout, payout)
    await expect(field(page, planA.name, plansCopy.payout)).toHaveValue(payout)
    await expect(sentence(page, planA.name)).toHaveText('')
  }
  await typeInCell(row(page, planA.name), plansCopy.payout, '499.99')
  await expect(sentence(page, planA.name)).toContainText('Plan A pays $499.99 when Tickets closed')
  // A measure without a baseline and a goal has no direction yet.
  await goTo(page, 'measures')
  await button(page, measuresCopy.add).click()
  await page.keyboard.type('Error rate')
  await goTo(page, 'plans')
  await field(page, planA.name, plansCopy.measure).selectOption('Error rate')
  await expect(sentence(page, planA.name)).toHaveText('')
})

test('the question keeps up with what another tab saves', async ({ page, context, baseURL }) => {
  const one = { ...paid, payoutsCents: { tom: 10_000 } }
  await open(page, baseURL, { ...sampleScenario, plans: [planA, planB, one] })
  await remove(page, paid.name).press('Enter')
  await expect(question(page)).toHaveAccessibleDescription(
    '1 amount goes with it and can’t be brought back.',
  )
  const other = await context.newPage()
  await other.goto('./#sources')
  const save = (scenario: Scenario) =>
    other.evaluate(([key, text]) => localStorage.setItem(key, text), [
      TEAM_KEY,
      JSON.stringify(scenario),
    ] as const)
  await save({ ...withPaid, plans: [planA, planB, { ...paid, name: 'Paid in Q3' }] })
  await expect(question(page)).toHaveAccessibleName('Remove Paid in Q3?')
  await expect(question(page)).toHaveAccessibleDescription(
    '9 amounts go with it and can’t be brought back.',
  )
  await save(sampleScenario)
  await expect(question(page)).toHaveCount(0)
})

test('a compared plan stays until another is in its place', async ({ page, baseURL }) => {
  await open(page, baseURL)
  // With only two plans there is nothing to choose yet, so the way leads to the Add buttons.
  let refusal = plansCopy.inUse(planA, false)
  await remove(page, planA.name).press('Enter')
  await expect(question(page)).toHaveAccessibleName(refusal.title)
  await expect(question(page)).toHaveAccessibleDescription(refusal.text)
  await button(page, refusal.no).press('Enter')
  await expect(remove(page, planA.name)).toBeFocused()
  await remove(page, planA.name).press('Enter')
  await button(page, refusal.yes).press('Enter')
  await expect(button(page, plansCopy.add.threshold)).toBeFocused()

  await button(page, plansCopy.add.actual).press('Enter')
  await page.keyboard.type(paid.name)
  refusal = plansCopy.inUse(planB, true)
  await remove(page, planB.name).press('Enter')
  await expect(question(page)).toHaveAccessibleDescription(refusal.text)
  await button(page, refusal.yes).press('Enter')
  await expect(menu(page, 1)).toBeFocused()
  expect((await stored(page)).plans).toHaveLength(3)

  await menu(page, 1).selectOption(paid.name)
  await remove(page, planB.name).press('Enter')
  await expect(question(page)).toHaveAccessibleName(plansCopy.askRemove(planB, 0).title)
  await button(page, plansCopy.askRemove(planB, 0).yes).press('Enter')
  await expect(row(page, planB.name)).toHaveCount(0)
  await expect(state(page)).toHaveText(teamCopy.saved)
  expect((await stored(page)).plans.map(({ name }) => name)).toEqual([planA.name, paid.name])
})

test('a plan of what was paid counts its amounts, leads to them, and says what goes with it', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL, withPaid)
  await expect(row(page, paid.name)).toContainText('9 of 10 people have an amount.')
  await expect(sentence(page, paid.name)).toHaveText(
    'Last year is what each person was paid, as entered.',
  )
  await remove(page, paid.name).press('Enter')
  await expect(question(page)).toHaveAccessibleDescription(
    '9 amounts go with it and can’t be brought back.',
  )
  await page.keyboard.press('Escape')
  await expect(remove(page, paid.name)).toBeFocused()
  expect((await stored(page)).plans).toEqual(withPaid.plans)

  await row(page, paid.name).getByRole('link', { name: plansCopy.toPeople }).click()
  await expect(page.getByRole('heading', { name: navCopy.screens.people })).toBeFocused()
})

test('a plan that isn’t compared says so, and how to choose it', async ({ page, baseURL }) => {
  await open(page, baseURL, withPaid)
  const says =
    'This plan isn’t compared. To compare it, choose it at the top, in “Compare this plan” or “with this one in its place”.'
  await expect(row(page, paid.name)).toContainText(says)
  await expect(page.getByText(says)).toHaveCount(1)
  await menu(page, 0).selectOption(paid.name)
  await expect(row(page, planA.name)).toContainText(says)
  await expect(page.getByText(says)).toHaveCount(1)
  // A new one isn't compared either.
  await button(page, plansCopy.add.scorecard).click()
  await expect(row(page, plansCopy.unnamed)).toContainText(says)
})

test('the words in a plan’s sentence are explained here too', async ({ page, baseURL }) => {
  await open(page, baseURL)
  for (const [word, text] of [
    ['total score', termCopy.totalScore],
    ['cap', termCopy.cap],
    ['minimum', termCopy.minimum],
  ]) {
    await sentence(page, planB.name).getByRole('button', { name: word }).click()
    const opened = page.locator('.explanation:popover-open')
    await expect(opened).toHaveText([text])
    await expect(opened).toBeInViewport({ ratio: 1 })
    expect(await accessibilityProblems(page)).toEqual([])
    await page.keyboard.press('Escape')
    await expect(opened).toHaveCount(0)
  }
})

for (const width of [1280, 375, 320]) {
  test(`with errors showing at ${width} pixels wide, nothing is wrong or off the side`, async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width, height: 812 })
    await open(page, baseURL, withPaid)
    await fontsReady(page)
    expect(await accessibilityProblems(page)).toEqual([])
    await typeInCell(row(page, planB.name), plansCopy.minimum, '121')
    await field(page, planA.name, plansCopy.name).fill('Last  year')
    await page.keyboard.press('Tab')
    for (const add of Object.values(plansCopy.add)) await button(page, add).click()
    // The minimum, both names that are now the same, four fields of a new bonus and two new names.
    await expect(page.locator('[aria-invalid]')).toHaveCount(9)
    // Told apart where they can only be heard or picked from a list.
    await expect(menu(page, 0).locator('option')).toHaveText([
      'Last  year (1)',
      planB.name,
      `${paid.name} (3)`,
      ...[4, 5, 6].map((place) => `${plansCopy.unnamed} (${place})`),
    ])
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
  // Without Tab, so the click is what would leave the field.
  await field(page, planA.name, plansCopy.threshold('tickets')).fill('abc')
  await button(page, plansCopy.add.scorecard).click()
  await expect(page.locator('.plan')).toHaveCount(3)

  await field(page, planA.name, plansCopy.threshold('tickets')).fill('110')
  await field(page, planA.name, plansCopy.payout).fill('abc')
  await remove(page, plansCopy.unnamed).click()
  await expect(question(page)).toBeVisible()
  // "No" leads back to the field in use.
  await page.keyboard.press('Escape')
  await expect(field(page, planA.name, plansCopy.payout)).toBeFocused()
})
