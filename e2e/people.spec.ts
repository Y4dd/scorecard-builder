// The People screen: a sheet of fields that types like a spreadsheet, and what it says about the figures.
import { expect, type Page, test } from '@playwright/test'
import { compareCopy } from '../src/copy/compare.ts'
import { fieldError } from '../src/copy/fields.ts'
import { measuresCopy } from '../src/copy/measures.ts'
import { peopleCopy } from '../src/copy/people.ts'
import { teamCopy } from '../src/copy/team.ts'
import { sampleScenario } from '../src/data/sampleScenario.ts'
import { countOf } from '../src/logic/people.ts'
import type { Problem } from '../src/logic/validate.ts'
import { TEAM_KEY } from '../src/store/saved.ts'
import type { ActualPlan, Scenario } from '../src/types.ts'
import { largeTeam } from './fixtures.ts'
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

const [tickets, solved, rating] = sampleScenario.measures
const paid: ActualPlan = {
  id: 'paid',
  name: 'What was paid',
  type: 'actual',
  payoutsCents: { tom: 50_000, priya: 0 },
}
const withPaid: Scenario = { ...sampleScenario, plans: [...sampleScenario.plans, paid] }

/** Thirty people, on as many columns as a laptop has to show: five measures and actual payouts. */
const large = largeTeam(30)
const [, wait, promoters, , stars] = large.measures
const at = (place: number, column: string) => `${large.performers[place - 1].name}, ${column}`

const open = async (page: Page, baseURL: string | undefined, team = sampleScenario) => {
  await placeScenario(page, baseURL as string, TEAM_KEY, team)
  await page.goto('./#people')
}
const stored = async (page: Page): Promise<Scenario> =>
  JSON.parse((await page.evaluate((key) => localStorage.getItem(key), TEAM_KEY)) ?? '')
const cell = (page: Page, label: string) => page.getByLabel(label, { exact: true })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const state = (page: Page) => page.getByRole('region', { name: teamCopy.label }).getByRole('status')
const words = (code: Problem['code']) => fieldError([{ code, field: 'name' }], 'name') as string
/** What stands under the rows, a text each. */
const remarks = (page: Page) => page.locator('.people-grid .mark')
const go = async (page: Page, screen: 'compare' | 'people') => {
  await page.evaluate((hash) => {
    location.hash = hash
  }, screen)
  await expect(page.locator('main.compare')).toBeVisible({ visible: screen === 'compare' })
}

test('a team typed in from nothing, by keyboard alone, is paid as it should be', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  const { performers } = sampleScenario
  await button(page, peopleCopy.removeAll).press('Enter')
  const question = peopleCopy.askRemove(performers, countOf(sampleScenario, performers))
  await expect(page.getByRole('dialog')).toHaveAccessibleDescription(question.text)
  await page.getByRole('dialog').getByRole('button', { name: question.yes }).press('Enter')
  await expect(page.locator('.people-grid tbody')).toHaveCount(0)
  await expect(button(page, peopleCopy.add)).toBeFocused()
  await expect(state(page)).toHaveText(teamCopy.saved)

  // From docs/decisions/kickoff.md.
  const people = [
    ['Tom Walsh', '$500', '130', '62', '4.1'],
    ['Priya Nair', '500.00', '100', '82%', '4.7'],
  ]
  for (const [name, bonus, ...results] of people) {
    await page.keyboard.press('Enter') // on "Add a person"
    await expect(
      page.locator('.people-grid tbody').last().getByRole('textbox').first(),
    ).toBeFocused()
    for (const text of [name, 'Support agent', bonus, ...results]) {
      await page.keyboard.type(text)
      await page.keyboard.press('Tab')
    }
    await expect(button(page, `${peopleCopy.remove} ${name}`)).toBeFocused()
    await page.keyboard.press('Tab')
  }
  await expect(state(page)).toHaveText(teamCopy.saved)
  await expect(remarks(page)).toHaveCount(0)
  await go(page, 'compare')
  expect(await readPayouts(page)).toEqual([
    ['Priya Nair', '88', '$0.00', '$440.00', '+$440.00'],
    ['Tom Walsh', '56', '$500.00', '$280.00', '−$220.00'],
    [compareCopy.cost, '', '$500.00', '$720.00', '+$220.00'],
  ])
})

test('a blank result makes someone Incomplete, and filled in again it brings them back', async ({
  page,
  baseURL,
}) => {
  const costs = async () => (await readCosts(page)).map(([, last]) => last)
  await open(page, baseURL)
  await go(page, 'compare')
  expect(await costs()).toEqual(['$2,500.00', '$2,652.50'])
  await go(page, 'people')
  await expect(remarks(page)).toHaveCount(1)

  // Mei Tan, at $500.00 and $387.50.
  const label = `Mei Tan, ${solved.name}`
  const mei = page.locator('.people-grid tbody').nth(2)
  await typeInCell(page, label, '')
  const [{ text }] = peopleCopy.remarks({ missing: [solved], short: [], far: [], unpaid: [] })
  expect(text).toContain('Incomplete')
  await expect(mei.locator('.mark')).toHaveText(text)
  await expect(cell(page, label)).toHaveAccessibleDescription(text)
  await expect(cell(page, label)).not.toHaveAttribute('aria-invalid')
  await expect(state(page)).toHaveText(teamCopy.saved)
  await go(page, 'compare')
  expect(await costs()).toEqual(['$2,000.00', '$2,265.00'])
  expect((await readPayouts(page)).map(([name]) => name)).not.toContain('Mei Tan')

  await go(page, 'people')
  await typeInCell(page, label, '75')
  await expect(mei.locator('.mark')).toHaveCount(0)
  await go(page, 'compare')
  expect(await costs()).toEqual(['$2,500.00', '$2,652.50'])
  expect(await readPayouts(page)).toContainEqual([
    'Mei Tan',
    '77.5',
    '$500.00',
    '$387.50',
    '−$112.50',
  ])
})

test('a repeated name and a figure that isn’t one are marked in place, and not saved', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL, withPaid)
  const name = cell(page, peopleCopy.nameField(2))
  await name.fill(' tom  walsh ')
  await name.press('Tab')
  // Both, because either can be the one to change.
  for (const place of [1, 2]) {
    await expect(cell(page, peopleCopy.nameField(place))).toHaveAccessibleDescription(
      words('nameTwice'),
    )
  }
  await expect(page.locator('.people-grid [aria-invalid]')).toHaveCount(2)
  await expect(state(page)).toContainText(teamCopy.notYet)
  await typeInCell(page, peopleCopy.nameField(2), 'Priya N.')
  await expect(page.locator('.people-grid [aria-invalid]')).toHaveCount(0)

  for (const [column, text, error] of [
    [tickets.name, 'abc', words('notANumber')],
    [peopleCopy.bonus, 'abc', peopleCopy.noAmount],
    [peopleCopy.bonus, '$1.500', peopleCopy.noAmount],
    [peopleCopy.bonus, '', peopleCopy.noAmount],
    [peopleCopy.bonus, '-5', words('money')],
    [paid.name, '1.005', words('money')],
    [paid.name, 'none', peopleCopy.noAmount],
  ]) {
    const field = cell(page, `Mei Tan, ${column}`)
    const before = await field.inputValue()
    await typeInCell(page, `Mei Tan, ${column}`, text)
    await expect(field).toHaveValue(text)
    await expect(field).toHaveAttribute('aria-invalid', 'true')
    await expect(field).toHaveAccessibleDescription(error)
    await expect(state(page)).toContainText(teamCopy.notYet)
    const { performers, results, plans } = await stored(page)
    expect(performers[2].bonusOpportunityCents).toBe(50_000)
    expect(results.filter(({ performerId }) => performerId === 'mei')).toHaveLength(3)
    expect(plans[2]).toMatchObject({ ...paid })
    await typeInCell(page, `Mei Tan, ${column}`, before)
    await expect(state(page)).toHaveText(teamCopy.saved)
  }
})

test('an actual payout is kept to the cent, and a blank one says what it leads to', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL, withPaid)
  const field = cell(page, `Mei Tan, ${paid.name}`)
  const [{ text }] = peopleCopy.remarks({ missing: [], short: [], far: [], unpaid: [paid] })
  await expect(field).toHaveAccessibleDescription(text)
  await expect(remarks(page)).toHaveCount(8)
  // $0 is an amount.
  await expect(cell(page, `Priya Nair, ${paid.name}`)).toHaveValue('$0')
  await expect(cell(page, `Priya Nair, ${paid.name}`)).toHaveAccessibleDescription('')
  await typeInCell(page, `Mei Tan, ${paid.name}`, '$1,250.5')
  await expect(field).toHaveValue('$1,250.50')
  await expect(field).toHaveAccessibleDescription('')
  const paidNow = async () => ((await stored(page)).plans[2] as ActualPlan).payoutsCents
  expect(await paidNow()).toEqual({ ...paid.payoutsCents, mei: 125_050 })
  await typeInCell(page, `Mei Tan, ${paid.name}`, '')
  await expect(state(page)).toHaveText(teamCopy.saved)
  expect((await paidNow()).mei).toBeNull()
})

test('a result that scores 0 says so, on the right side, once it is left', async ({
  page,
  baseURL,
}) => {
  const lower = { ...rating, name: 'Mistakes', baseline: 5, goal: 1 }
  await open(page, baseURL, { ...sampleScenario, measures: [tickets, solved, lower] })
  const label = `Tom Walsh, ${tickets.name}`
  const tom = page.locator('.people-grid tbody').first()
  await cell(page, label).fill('')
  await cell(page, label).pressSequentially('7')
  // Not in the middle of 79 or 790.
  await expect(tom.locator('.mark')).toHaveCount(0)
  await cell(page, label).press('Tab')
  const below = `${tickets.name}: 7 is below the baseline of 80, so it scores 0.`
  await expect(tom.locator('.mark')).toHaveText(below)
  await typeInCell(page, 'Tom Walsh, Mistakes', '6')
  const above = 'Mistakes: 6 is above the baseline of 5, so it scores 0.'
  await expect(tom.locator('.mark')).toHaveText(`${below} ${above}`)
  await expect(cell(page, label)).toHaveAccessibleDescription(below)
  await expect(cell(page, 'Tom Walsh, Mistakes')).toHaveAccessibleDescription(above)
  // At the baseline, it isn't below it.
  await typeInCell(page, label, '80')
  await expect(tom.locator('.mark')).toHaveText(above)
})

test('a result far past the goal gets a question about the figure, and is saved all the same', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  const label = `Tom Walsh, ${rating.name}`
  const tom = page.locator('.people-grid tbody').first()
  await typeInCell(page, label, '5')
  await expect(tom.locator('.mark')).toHaveCount(0)
  await typeInCell(page, label, '72')
  const question = `${rating.name}: 72 is far past the goal of 4.6. Is it the right number, in the right column?`
  await expect(tom.locator('.mark')).toHaveText(question)
  await expect(cell(page, label)).toHaveAccessibleDescription(question)
  await expect(cell(page, label)).not.toHaveAttribute('aria-invalid')
  await expect(state(page)).toHaveText(teamCopy.saved)
})

test('Enter goes down a column and Shift+Enter up, and what is typed there replaces the old', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  await cell(page, `Tom Walsh, ${solved.name}`).focus()
  await page.keyboard.press('Shift+Enter')
  await expect(cell(page, `Tom Walsh, ${solved.name}`)).toBeFocused()
  await page.keyboard.press('Enter')
  await page.keyboard.type('71')
  await page.keyboard.press('Enter')
  await page.keyboard.type('72')
  // Past the line under Jordan Blake.
  for (let i = 0; i < 3; i++) await page.keyboard.press('Enter')
  await expect(cell(page, `Luis Ortega, ${solved.name}`)).toBeFocused()
  await page.keyboard.press('Shift+Enter')
  await page.keyboard.type('73')
  await page.keyboard.press('Enter')
  await expect(state(page)).toHaveText(teamCopy.saved)
  const values = (await stored(page)).results
    .filter(({ measureId }) => measureId === solved.id)
    .map(({ performerId, value }) => [performerId, value])
  expect(Object.fromEntries(values)).toMatchObject({ tom: 62, priya: 71, mei: 72, jordan: 73 })

  // Enter held down stops at the button. (Playwright repeats a key that is pressed again.)
  await cell(page, `Eva Lind, ${solved.name}`).focus()
  for (let i = 0; i < 12; i++) await page.keyboard.down('Enter')
  await page.keyboard.up('Enter')
  await expect(page.locator('.people-grid tbody')).toHaveCount(10)
  await expect(button(page, peopleCopy.add)).toBeFocused()

  // Any other key held down goes on past it.
  await button(page, peopleCopy.removeAll).focus()
  await page.keyboard.down('Shift')
  await page.keyboard.down('Tab')
  await page.keyboard.down('Tab')
  await page.keyboard.up('Tab')
  await page.keyboard.up('Shift')
  await expect(button(page, `${peopleCopy.remove} Noor Hassan`)).toBeFocused()

  // From the last row to the button, which adds nobody until it is pressed itself.
  await cell(page, `Noor Hassan, ${solved.name}`).press('Enter')
  await expect(button(page, peopleCopy.add)).toBeFocused()
  await expect(page.locator('.people-grid tbody')).toHaveCount(10)
  await page.keyboard.press('Enter')
  await expect(cell(page, peopleCopy.nameField(11))).toBeFocused()
  await expect(cell(page, peopleCopy.nameField(11))).toHaveAccessibleDescription(words('noName'))
})

test('a click right after typing works, though the lines above the button come and go', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  const rows = page.locator('.people-grid tbody')
  await button(page, peopleCopy.add).click()
  await typeInCell(page, peopleCopy.nameField(11), 'Bo Li')
  await typeInCell(page, `Bo Li, ${peopleCopy.bonus}`, '500')
  for (const { name } of [tickets, solved]) await typeInCell(page, `Bo Li, ${name}`, '90')
  await expect(remarks(page).last()).toContainText(rating.name)
  // Without Tab, so the click is what leaves the field.
  await cell(page, `Bo Li, ${rating.name}`).fill('4.5')
  await button(page, peopleCopy.add).click()
  await expect(rows).toHaveCount(12)
  await expect(cell(page, peopleCopy.nameField(12))).toBeFocused()

  await cell(page, `Person 12, ${rating.name}`).fill('abc')
  await button(page, peopleCopy.add).click()
  await expect(rows).toHaveCount(13)
  await cell(page, `Bo Li, ${rating.name}`).fill('')
  await button(page, `${peopleCopy.remove} Person 13`).click()
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('a person goes with their results and payouts, after a question', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL, withPaid)
  const tom = sampleScenario.performers[0]
  const leave = button(page, `${peopleCopy.remove} ${tom.name}`)
  await leave.press('Enter')
  const question = peopleCopy.askRemove([tom], { results: 3, payouts: 1 })
  const asked = page.getByRole('dialog')
  await expect(asked).toHaveAccessibleName('Remove Tom Walsh?')
  await expect(asked).toHaveAccessibleDescription(question.text)
  await expect(asked).toContainText('3 results and 1 actual payout go with')
  await page.keyboard.press('Escape')
  await expect(leave).toBeFocused()
  await leave.press('Enter')
  await button(page, question.yes).press('Enter')
  await expect(page.locator('.people-grid tbody')).toHaveCount(9)
  // On the row that took its place.
  await expect(button(page, `${peopleCopy.remove} Priya Nair`)).toBeFocused()
  await expect(state(page)).toHaveText(teamCopy.saved)
  const team = await stored(page)
  expect(JSON.stringify(team)).not.toMatch(/"tom"|Tom Walsh/)
  expect((team.plans[2] as ActualPlan).payoutsCents).toEqual({ priya: 0 })
  expect(team.results).toHaveLength(27)
})

test('the period is what Compare calls it, and a new measure has a column at once', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  await page.getByLabel(peopleCopy.period).fill('July to September')
  await go(page, 'compare')
  await expect(page.locator('main.compare')).toContainText('If July to September repeated')
  // Without a name, a baseline or a goal yet.
  await page.evaluate(() => {
    location.hash = 'measures'
  })
  await button(page, measuresCopy.add).click()
  await go(page, 'people')
  await expect(page.getByRole('columnheader', { name: measuresCopy.unnamed })).toBeVisible()
  await typeInCell(page, `Tom Walsh, ${measuresCopy.unnamed}`, '3')
  await expect(cell(page, `Tom Walsh, ${measuresCopy.unnamed}`)).toHaveAccessibleDescription('')
  await expect(remarks(page)).toHaveCount(9)
})

test('with thirty people and five measures, a key is quick', async ({ page, baseURL }) => {
  await open(page, baseURL, large)
  const field = cell(page, at(15, wait.name))
  await expect(field).toHaveValue('47')
  // The page is drawn before the event is over, so this is the whole of what a key costs but the paint.
  const times = await field.evaluate((input) => {
    const type = (text: string) => {
      const start = performance.now()
      ;(input as HTMLInputElement).value = text
      input.dispatchEvent(new InputEvent('input', { bubbles: true }))
      return performance.now() - start
    }
    return Array.from({ length: 40 }, (_, i) => type(String(100 + i))).sort((a, b) => a - b)
  })
  // As for a slider: the target is 100 ms, and the limit is loose so CI doesn't flake.
  expect(times[20]).toBeLessThan(500)
  await expect(state(page)).toHaveText(teamCopy.saved)
  expect((await stored(page)).results).toContainEqual({
    performerId: 'person-15',
    measureId: wait.id,
    value: 139,
  })
})

/** Where the focused field is, and what may cover it: the headings, and the name in its row. */
const focused = (page: Page) =>
  page.evaluate(() => {
    const box = (el: Element | null | undefined) => {
      const { top, right, bottom, left } = (el ?? document.body).getBoundingClientRect()
      return { top, right, bottom, left }
    }
    const row = document.activeElement?.closest('tr')
    return {
      field: box(document.activeElement),
      heading: box(document.querySelector('.people-grid thead th')),
      name: box(row?.querySelector('th')),
      window: { bottom: innerHeight, right: document.documentElement.clientWidth },
    }
  })

test('on a laptop thirty people fit, and the field in use is never under the headings', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1024, height: 600 })
  const performers = large.performers.map((one) => ({ ...one, role: 'Account manager' }))
  await open(page, baseURL, { ...large, performers })
  await fontsReady(page)
  expect(await sideways(page)).toBe(0)
  const cut = await cell(page, at(1, peopleCopy.role)).evaluate(
    (field) => field.scrollWidth - field.clientWidth,
  )
  expect(cut, 'the role is whole').toBeLessThanOrEqual(0)
  const box = page.locator('.scrolls.fits')
  expect(await box.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0)
  const inView = async (what: string) => {
    await expect
      .poll(async () => {
        const { field, heading, window } = await focused(page)
        return field.top >= heading.bottom && field.bottom <= window.bottom
      }, what)
      .toBe(true)
  }
  await cell(page, at(1, wait.name)).focus()
  for (let i = 2; i <= 30; i++) {
    await page.keyboard.press('Enter')
    if (i % 4 === 2) await inView(`down to ${i}`)
  }
  expect((await focused(page)).heading.top).toBeGreaterThanOrEqual(-1)
  for (let i = 29; i > 0; i--) {
    await page.keyboard.press('Shift+Enter')
    if (i % 4 === 1) await inView(`up to ${i}`)
  }
  await cell(page, peopleCopy.nameField(20)).focus()
  for (let i = 1; i <= 40; i++) {
    await page.keyboard.press('Shift+Tab')
    if (i % 5 === 0) await inView(`${i} fields back`)
  }
})

test('on a phone the name stays beside the field in use', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 375, height: 700 })
  await open(page, baseURL, large)
  await fontsReady(page)
  await cell(page, peopleCopy.nameField(2)).focus()
  const beside = async (what: string) => {
    await expect
      .poll(async () => {
        const { field, name, window } = await focused(page)
        return name.left >= 0 && field.left >= name.right - 2 && field.right <= window.right
      }, what)
      .toBe(true)
  }
  for (const column of [peopleCopy.role, peopleCopy.bonus, ...large.measures, large.plans[0]]) {
    await page.keyboard.press('Tab')
    const name = typeof column === 'string' ? column : column.name
    await expect(cell(page, at(2, name))).toBeFocused()
    await beside(name)
  }
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Shift+Tab')
    await beside(`${i} back`)
  }
  expect(await sideways(page)).toBe(0)
})

for (const width of [1280, 375, 320]) {
  test(`with errors showing at ${width} pixels wide, nothing is wrong or off the side`, async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width, height: 812 })
    await open(page, baseURL, largeTeam(5))
    await fontsReady(page)
    await typeInCell(page, at(2, peopleCopy.bonus), '-1')
    await typeInCell(page, at(2, wait.name), 'abc')
    await typeInCell(page, at(2, promoters.name), '-20')
    await typeInCell(page, at(2, stars.name), '')
    await typeInCell(page, at(2, large.plans[0].name), '1.005')
    await typeInCell(page, peopleCopy.nameField(3), large.performers[0].name)
    await button(page, peopleCopy.add).click()
    await expect(page.locator('.people-grid [aria-invalid]')).toHaveCount(7)
    expect(await accessibilityProblems(page)).toEqual([])
    expect(await sideways(page)).toBe(0)
    // No words run into the next column, or past the last.
    const over = await page
      .locator('.people-grid .field > p, .people-grid thead :is(th, .hint)')
      .evaluateAll((all) =>
        all.filter((el) => el.scrollWidth > el.clientWidth).map((el) => el.textContent),
      )
    expect(over).toEqual([])
    await enlarge(page)
    expect(await sideways(page), 'with large text').toBe(0)
    await button(page, peopleCopy.removeAll).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    expect(await accessibilityProblems(page), 'the question').toEqual([])
  })
}
