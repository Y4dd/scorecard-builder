// What counts while somebody types: half a value is never saved or shown as a result, and a finished one is
// never lost, whichever way the field is left. The rules themselves are tested in src/store/saved.test.ts.
import { readFile } from 'node:fs/promises'
import { expect, type Page, test } from '@playwright/test'
import { navCopy } from '../src/copy/app.ts'
import { compareCopy } from '../src/copy/compare.ts'
import { fileButtonsCopy } from '../src/copy/fileButtons.ts'
import { measuresCopy } from '../src/copy/measures.ts'
import { peopleCopy } from '../src/copy/people.ts'
import { plansCopy } from '../src/copy/plans.ts'
import { teamCopy } from '../src/copy/team.ts'
import { weightsCopy } from '../src/copy/weights.ts'
import { sampleScenario } from '../src/data/sampleScenario.ts'
import { TEAM_KEY } from '../src/store/saved.ts'
import type { ActualPlan, Scenario } from '../src/types.ts'
import {
  fontsReady,
  moveSlider,
  placeScenario,
  readCosts,
  readPayouts,
  typeInCell,
} from './helpers.ts'

const [tickets, solved, rating] = sampleScenario.measures
const [tom] = sampleScenario.performers
const [planA, planB] = sampleScenario.plans
const paid: ActualPlan = {
  id: 'paid',
  name: 'Last year',
  type: 'actual',
  payoutsCents: { tom: 50_000 },
}
/** The sample's figures, a third plan with typed amounts, and a baseline that rests on some periods. */
const mine: Scenario = {
  ...sampleScenario,
  name: 'North desk',
  measures: [{ ...tickets, baselinePeriods: 4 }, solved, rating],
  plans: [planA, planB, paid],
}

type Editor = 'measures' | 'people' | 'plans'
const open = async (page: Page, baseURL: string | undefined, screen: Editor | 'compare') => {
  await placeScenario(page, baseURL as string, TEAM_KEY, mine)
  await page.goto(`./#${screen}`)
  await fontsReady(page)
}
const stored = async (page: Page) => page.evaluate((key) => localStorage.getItem(key), TEAM_KEY)
const storedTeam = async (page: Page): Promise<Scenario> => JSON.parse((await stored(page)) ?? '')
/** What is stored as Tom's tickets, the first result in the grid. */
const ticketsOf = ({ results }: Scenario) =>
  results.find(({ performerId, measureId }) => performerId === tom.id && measureId === tickets.id)
    ?.value
const state = (page: Page) => page.getByRole('region', { name: teamCopy.label }).getByRole('status')
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true })
const name = (page: Page) => page.getByLabel(teamCopy.name)
const title = (page: Page) => page.locator('.result h2')
/** A field of a measure or a plan. */
const inRow = (row: string, label: string) => (page: Page) =>
  page.getByRole('group', { name: row, exact: true }).getByLabel(label, { exact: true })
const inGrid = (label: string) => (page: Page) => page.getByLabel(label, { exact: true })
const cellOf = (column: string) => inGrid(peopleCopy.field(tom, 1, column))
const result = cellOf(tickets.name)
const goal = inRow(tickets.name, measuresCopy.goal)

/** As when the browser shows another tab, or this one again, which Playwright's pages never do. */
const hide = (page: Page, hidden: boolean) =>
  page.evaluate((hidden) => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: hidden })
    document.dispatchEvent(new Event('visibilitychange', { bubbles: true }))
  }, hidden)

/** As when another window takes the focus from this one: the field is still the one in use here. */
const otherWindow = (page: Page) =>
  page.evaluate(() => {
    document.activeElement?.dispatchEvent(new FocusEvent('blur'))
    document.activeElement?.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
  })

/** Reloads, and leaves the page when the browser asks. True when it asked. */
async function reload(page: Page) {
  let asked = false
  page.once('dialog', async (dialog) => {
    asked = true
    await dialog.accept()
  })
  await page.reload()
  return asked
}

const fields: [what: string, Editor, (page: Page) => ReturnType<Page['getByLabel']>, string][] = [
  ['a baseline', 'measures', inRow(tickets.name, measuresCopy.baseline), '9o5'],
  ['a goal', 'measures', goal, '9o5'],
  ['a measure’s cap', 'measures', inRow(tickets.name, measuresCopy.cap), '130o'],
  ['a number of periods', 'measures', inRow(tickets.name, measuresCopy.periods), '9o5'],
  ['a bonus opportunity', 'people', cellOf(peopleCopy.bonus), '9o5'],
  ['a result', 'people', result, '9o5'],
  ['an actual payout', 'people', cellOf(peopleCopy.plan(paid)), '9o5'],
  ['a threshold', 'plans', inRow(planA.name, plansCopy.threshold(tickets.unit)), '9o5'],
  ['a payout', 'plans', inRow(planA.name, plansCopy.payout), '9o5'],
  ['a plan’s cap', 'plans', inRow(planB.name, plansCopy.cap), '90o'],
  ['a minimum', 'plans', inRow(planB.name, plansCopy.minimum), '9o5'],
]
const names: [what: string, Editor, (page: Page) => ReturnType<Page['getByLabel']>][] = [
  ['the team’s name', 'measures', name],
  ['a measure’s name', 'measures', inRow(tickets.name, measuresCopy.name)],
  ['a person’s name', 'people', inGrid(peopleCopy.nameField(1))],
  ['a plan’s name', 'plans', inRow(planA.name, plansCopy.name)],
]

test.describe('half a value', () => {
  for (const [what, screen, field, typed] of fields) {
    test(`${what} is neither saved nor shown`, async ({ page, baseURL }) => {
      await open(page, baseURL, screen)
      const before = await stored(page)
      const [payouts, costs] = [await readPayouts(page), await readCosts(page)]
      const value = await field(page).inputValue()
      await field(page).selectText()
      await field(page).pressSequentially(typed)
      expect(await stored(page)).toBe(before)
      await field(page).press('Tab')
      await expect(state(page)).toContainText(teamCopy.notYet)
      expect(await stored(page)).toBe(before)
      expect([await readPayouts(page), await readCosts(page)]).toEqual([payouts, costs])
      expect(await reload(page)).toBe(true)
      await expect(field(page)).toHaveValue(value)
      await expect(state(page)).toHaveText(teamCopy.saved)
    })
  }

  for (const [what, screen, field] of names) {
    test(`${what} cleared letter by letter is neither saved nor shown`, async ({
      page,
      baseURL,
    }) => {
      await open(page, baseURL, screen)
      const before = await stored(page)
      // Its row is named after it, so it isn't found under its label any more.
      const input = await field(page).elementHandle()
      const value = (await input?.inputValue()) ?? ''
      await input?.focus()
      await page.keyboard.press('End')
      for (const _ of value) await page.keyboard.press('Backspace')
      await page.keyboard.press('Tab')
      expect(await input?.inputValue()).toBe('')
      await expect(state(page)).toContainText(teamCopy.notYet)
      expect(await stored(page)).toBe(before)
      expect(await reload(page)).toBe(true)
      await expect(field(page)).toHaveValue(value)
    })
  }

  test('a goal cleared with Backspace stays 120', async ({ page, baseURL }) => {
    await open(page, baseURL, 'measures')
    await goal(page).press('End')
    for (const _ of '120') await goal(page).press('Backspace')
    await goal(page).press('Tab')
    await expect(state(page)).toContainText(teamCopy.notYet)
    expect((await storedTeam(page)).measures[0].goal).toBe(120)
  })

  test('a weight that fits the total only on the way isn’t saved', async ({ page, baseURL }) => {
    await open(page, baseURL, 'measures')
    const before = await stored(page)
    await typeInCell(page.getByRole('group', { name: tickets.name }), measuresCopy.weight, '45')
    const weight = inRow(solved.name, measuresCopy.weight)(page)
    await weight.selectText()
    await weight.pressSequentially('25') // 100% together
    await expect(state(page)).toHaveText(teamCopy.saved)
    await weight.pressSequentially('5')
    await weight.press('Tab')
    await expect(state(page)).toContainText(teamCopy.notYet)
    expect(await stored(page)).toBe(before)
  })

  test('looking up a word on the way doesn’t finish a value', async ({ page, baseURL }) => {
    await open(page, baseURL, 'measures')
    const before = await stored(page)
    await goal(page).selectText()
    await goal(page).pressSequentially('9')
    await page.locator('.intro .term').first().click()
    await expect(page.locator('.explanation:popover-open')).toBeVisible()
    await expect(goal(page)).toBeFocused()
    await page.keyboard.type('o5')
    await page.keyboard.press('Tab')
    await expect(goal(page)).toHaveValue('9o5')
    expect(await stored(page)).toBe(before)
  })

  test('the results keep to the last name that was finished', async ({ page, baseURL }) => {
    await open(page, baseURL, 'compare')
    await name(page).selectText()
    await name(page).pressSequentially('South')
    await expect(title(page)).toHaveText(mine.name)
    await name(page).press('Enter')
    await expect(title(page)).toHaveText('South')
    expect((await storedTeam(page)).name).toBe('South')
    // Enter finished that one, so this is the next.
    await name(page).press('End')
    for (const _ of 'South') await name(page).press('Backspace')
    await name(page).press('Enter')
    await expect(state(page)).toContainText(teamCopy.notYet)
    await expect(title(page)).toHaveText('South')
    expect((await storedTeam(page)).name).toBe('South')
  })

  for (const [where, away, back] of [
    ['tab', (page: Page) => hide(page, true), (page: Page) => hide(page, false)],
    ['window', otherWindow, () => {}],
  ] as const) {
    test(`what was kept while another ${where} was looked at is taken back`, async ({
      page,
      baseURL,
    }) => {
      await open(page, baseURL, 'people')
      const before = await storedTeam(page)
      await result(page).selectText()
      await result(page).pressSequentially('9')
      // It could be the whole number, so it is kept while the page is out of sight.
      await away(page)
      expect(ticketsOf(await storedTeam(page))).toBe(9)
      await back(page)
      await result(page).pressSequentially('o5')
      await result(page).press('Tab')
      await expect(state(page)).toContainText(teamCopy.notYet)
      expect(await storedTeam(page)).toEqual(before)
    })
  }
})

test.describe('a finished value is kept', () => {
  const value = async (page: Page) => ticketsOf(await storedTeam(page))
  const type = async (page: Page, baseURL: string | undefined) => {
    await open(page, baseURL, 'people')
    await result(page).selectText()
    await result(page).pressSequentially('131')
    await expect(state(page)).toHaveText(teamCopy.saved)
  }

  for (const key of ['Tab', 'Shift+Tab', 'Enter']) {
    test(`after ${key}`, async ({ page, baseURL }) => {
      await type(page, baseURL)
      await result(page).press(key)
      expect(await value(page)).toBe(131)
    })
  }

  test('after Enter in a field that stays in use', async ({ page, baseURL }) => {
    await open(page, baseURL, 'measures')
    await goal(page).fill('125')
    await goal(page).press('Enter')
    await expect(goal(page)).toBeFocused()
    expect((await storedTeam(page)).measures[0].goal).toBe(125)
  })

  test('after a reload, without a question', async ({ page, baseURL }) => {
    await type(page, baseURL)
    expect(await reload(page)).toBe(false)
    await expect(result(page)).toHaveValue('131')
    expect(await value(page)).toBe(131)
  })

  // As when it is closed, which Playwright's WebKit doesn't do to the end.
  test('after leaving for another page, without a question', async ({ page, baseURL }) => {
    await type(page, baseURL)
    let asked = false
    page.once('dialog', async (dialog) => {
      asked = true
      await dialog.accept()
    })
    await page.goto('about:blank')
    await page.goto('./#people')
    await expect(result(page)).toHaveValue('131')
    expect(asked).toBe(false)
  })

  test('after another tab, or another window, is looked at', async ({ page, baseURL }) => {
    await type(page, baseURL)
    await hide(page, true)
    expect(await value(page)).toBe(131)
    await hide(page, false)
    await result(page).pressSequentially('5')
    await otherWindow(page)
    expect(await value(page)).toBe(1315)
  })

  test('after a click on a link, on “Back”, and on nothing in particular', async ({
    page,
    baseURL,
  }) => {
    await type(page, baseURL)
    await link(page, navCopy.screens.compare).click()
    await expect(page.locator('.payouts')).toBeVisible()
    expect(await value(page)).toBe(131)

    await link(page, navCopy.screens.people).click()
    await result(page).fill('132')
    await page.goBack()
    await expect(page.locator('.payouts')).toBeVisible()
    expect(await value(page)).toBe(132)

    await link(page, navCopy.screens.people).click()
    await result(page).fill('133')
    await page.getByRole('heading', { level: 2 }).click()
    expect(await value(page)).toBe(133)

    await result(page).fill('134')
    await link(page, teamCopy.lookAtSample).click()
    await expect(link(page, teamCopy.back)).toBeVisible()
    expect(await value(page)).toBe(134)
  })

  test('together with what a button or a box changes', async ({ page, baseURL }) => {
    await type(page, baseURL)
    await button(page, peopleCopy.removeAll).click()
    await page.keyboard.press('Escape')
    expect(await value(page)).toBe(131)
    await result(page).fill('132')
    await button(page, `${peopleCopy.remove} Priya Nair`).click()
    await page.getByRole('dialog').getByRole('button').last().click()
    const team = await storedTeam(page)
    expect([team.performers.length, ticketsOf(team)]).toEqual([9, 132])

    // By the box itself: a browser ticks it before it tells of the click.
    await link(page, navCopy.screens.measures).click()
    await goal(page).fill('125')
    await inRow(tickets.name, measuresCopy.countsVolume)(page).click()
    const [first] = (await storedTeam(page)).measures
    expect([first.goal, first.countsVolume]).toEqual([125, !tickets.countsVolume])

    // This button writes over the version that the results show.
    await link(page, navCopy.screens.compare).click()
    await moveSlider(page, tickets.name, 50)
    await name(page).fill('South desk')
    await button(page, weightsCopy.apply).click()
    const applied = await storedTeam(page)
    expect([applied.name, applied.measures[0].weightTenths]).toEqual(['South desk', 500])
  })

  test('and the click that finishes it still lands, though the page moves', async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 })
    await open(page, baseURL, 'compare')
    const rename = async (text: string) => {
      await name(page).evaluate((field: HTMLInputElement) => field.focus({ preventScroll: true }))
      await page.keyboard.press('ControlOrMeta+a')
      await page.keyboard.insertText(text)
    }
    const top = async () => (await page.locator('.payouts').boundingBox())?.y

    // While nothing can be saved, a phone has the file buttons at the top, with more words than "Saved".
    await page.evaluate(() => {
      const { setItem } = Storage.prototype
      Object.assign(window, { makeRoom: () => Object.assign(Storage.prototype, { setItem }) })
      Storage.prototype.setItem = () => {
        throw new Error('QuotaExceededError')
      }
    })
    const hide = page.getByLabel(compareCopy.hideNames)
    await hide.scrollIntoViewIfNeeded()
    await rename('South desk')
    const before = await top()
    await hide.click()
    await expect(hide).toBeChecked()
    await expect(state(page)).toContainText(teamCopy.failed)
    expect(await top()).not.toBe(before)

    // A row that opens, while the page moves back up. Only WebKit doesn't scroll along by itself.
    await page.evaluate('makeRoom()')
    const row = page.locator('.payouts .opens').first()
    await row.scrollIntoViewIfNeeded()
    await rename('South')
    await row.locator('td').last().click()
    await expect(row.getByRole('button')).toHaveAttribute('aria-expanded', 'true')
    await expect(state(page)).toHaveText(teamCopy.saved)
    expect((await storedTeam(page)).name).toBe('South')
  })

  for (const by of ['mouse', 'keyboard'] as const) {
    test(`in a copy downloaded by ${by}`, async ({ page, baseURL }, testInfo) => {
      await type(page, baseURL)
      const file = page.waitForEvent('download')
      if (by === 'mouse') await button(page, fileButtonsCopy.download).click()
      else await button(page, fileButtonsCopy.download).press('Enter')
      const path = testInfo.outputPath('copy.json')
      await (await file).saveAs(path)
      const copy: Scenario = JSON.parse(await readFile(path, 'utf8'))
      expect(ticketsOf(copy)).toBe(131)
      expect(copy).toEqual(await storedTeam(page))
    })
  }

  test('on paper', async ({ page, baseURL }) => {
    await open(page, baseURL, 'compare')
    await name(page).fill('South desk')
    await page.evaluate(() => dispatchEvent(new Event('beforeprint')))
    await expect(page.locator('.about')).toContainText('South desk')
  })

  test('or the browser asks, when there is no room for it', async ({ page, baseURL }) => {
    await type(page, baseURL)
    await page.evaluate(() => {
      Storage.prototype.setItem = () => {
        throw new Error('QuotaExceededError')
      }
    })
    const asked = page.waitForEvent('dialog')
    await page.close({ runBeforeUnload: true })
    const dialog = await asked
    expect(dialog.type()).toBe('beforeunload')
    await dialog.dismiss()
    await expect(state(page)).toContainText(teamCopy.failed)
    await expect(result(page)).toHaveValue('131')
  })

  test('and never replaced by another tab’s version without a question', async ({
    page,
    baseURL,
    context,
  }) => {
    await type(page, baseURL)
    const other = await context.newPage()
    await other.goto('./')
    await name(other).fill('From the other tab')
    await name(other).press('Tab')
    await expect(state(page)).toContainText(teamCopy.conflict)
    await expect(result(page)).toHaveValue('131')
    await button(page, teamCopy.keepThis).click()
    await expect(title(other)).toHaveText(mine.name)
    expect(await value(page)).toBe(131)
  })
})

// The team only knows that it isn't a number.
test.describe('what isn’t a number is still there on coming back, with its error', () => {
  const all = [
    ...fields,
    ['a weight', 'measures', inRow(tickets.name, measuresCopy.weight)] as const,
  ]
  const lookAway = async (page: Page, back: Editor) => {
    await link(page, navCopy.screens.compare).click()
    await expect(page.locator('.payouts')).toBeVisible()
    await link(page, navCopy.screens[back]).click()
  }

  for (const editor of ['measures', 'people', 'plans'] as const) {
    test(`to ${editor}`, async ({ page, baseURL }) => {
      await open(page, baseURL, editor)
      const mistyped = all
        .filter(([, screen]) => screen === editor)
        // A text of its own each, so that none can stand in for another.
        .map(([what, , field], i) => ({ what, field: field(page), text: `9o${i}` }))
      for (const { field, text } of mistyped) {
        await field.fill(text)
        await field.press('Tab')
      }
      await lookAway(page, editor)
      for (const { what, field, text } of mistyped) {
        await expect(field, what).toHaveValue(text)
        await expect(field, what).toHaveAttribute('aria-invalid', 'true')
      }
    })
  }

  test('and an empty field beside it stays empty', async ({ page, baseURL }) => {
    await open(page, baseURL, 'measures')
    await button(page, measuresCopy.add).click()
    const added = (label: string) =>
      page.getByRole('group').last().getByLabel(label, { exact: true })
    // The field is still in use when the link is clicked.
    await added(measuresCopy.goal).fill('9o5')
    await lookAway(page, 'measures')
    await expect(added(measuresCopy.goal)).toHaveValue('9o5')
    await expect(added(measuresCopy.baseline)).toHaveValue('')

    // Once cleared, or put right, the old text is gone for good.
    for (const [text, shown] of [
      ['', ''],
      ['1250', '1,250'],
    ]) {
      await added(measuresCopy.goal).fill(text)
      await lookAway(page, 'measures')
      await expect(added(measuresCopy.goal)).toHaveValue(shown)
    }
  })
})

test('leaving a field in which nothing was typed saves nothing', async ({ page, baseURL }) => {
  await open(page, baseURL, 'people')
  const before = await stored(page)
  await result(page).focus()
  for (const key of ['Tab', 'Tab', 'Enter', 'Shift+Tab']) await page.keyboard.press(key)
  await link(page, navCopy.screens.compare).click()
  await hide(page, true)
  expect(await stored(page)).toBe(before)
})

test.describe('Escape', () => {
  const every = [
    ...fields,
    ...names.map(([what, screen, field]) => [what, screen, field, 'S'] as const),
    ['a weight', 'measures', inRow(tickets.name, measuresCopy.weight), '4o'] as const,
    ['the period', 'people', inGrid(peopleCopy.period), '2'] as const,
  ]
  for (const [what, screen, field, typed] of every) {
    test(`${what} is what it was again`, async ({ page, baseURL }) => {
      await open(page, baseURL, screen)
      const before = await stored(page)
      const input = await field(page).elementHandle()
      const value = await input?.inputValue()
      await input?.selectText()
      await page.keyboard.type(typed)
      expect(await input?.inputValue()).toBe(typed)
      await page.keyboard.press('Escape')
      expect(await input?.inputValue()).toBe(value)
      expect(await input?.evaluate((el) => el === document.activeElement)).toBe(true)
      await page.keyboard.press('Tab')
      expect(await input?.inputValue()).toBe(value)
      await expect(state(page)).toHaveText(teamCopy.saved)
      // To the letter, so with its time: the team counts as unchanged.
      expect(await stored(page)).toBe(before)
      expect(await reload(page)).toBe(false)
    })
  }

  test('what isn’t a number leaves what the field showed', async ({ page, baseURL }) => {
    await open(page, baseURL, 'measures')
    // The same number, written in another way.
    await goal(page).fill('120.0')
    await goal(page).press('Escape')
    await expect(goal(page)).toHaveValue('120')

    // Two texts that aren't numbers are the same to the team.
    await goal(page).fill('9o5')
    await goal(page).press('Tab')
    await goal(page).focus()
    await page.keyboard.press('Escape')
    await expect(goal(page)).toHaveValue('9o5')
    await page.keyboard.type('x')
    await page.keyboard.press('Escape')
    await expect(goal(page)).toHaveValue('9o5')
    await expect(goal(page)).toHaveAttribute('aria-invalid', 'true')

    await button(page, measuresCopy.add).click()
    const added = page.getByRole('group').last().getByLabel(measuresCopy.goal, { exact: true })
    for (const lookAway of [() => {}, otherWindow]) {
      await added.fill('abc')
      await lookAway(page)
      await added.press('Escape')
      await expect(added).toHaveValue('')
    }
  })

  test('never replaces what another tab has saved since', async ({ page, baseURL, context }) => {
    await open(page, baseURL, 'people')
    await result(page).selectText()
    await page.keyboard.type('9')
    await otherWindow(page) // so the 9 is saved, and the other tab builds on it
    const other = await context.newPage()
    await other.goto('./#people')
    await typeInCell(other, peopleCopy.field(tom, 1, tickets.name), '140')
    await expect(result(page)).toHaveValue('140')
    await page.keyboard.press('Escape')
    await expect(result(page)).toHaveValue('140')
    await page.keyboard.press('Tab')
    expect(ticketsOf(await storedTeam(page))).toBe(140)
  })

  test('takes back what was kept while another tab was looked at', async ({ page, baseURL }) => {
    await open(page, baseURL, 'people')
    const before = await storedTeam(page)
    await result(page).selectText()
    await page.keyboard.type('9')
    await hide(page, true)
    expect(ticketsOf(await storedTeam(page))).toBe(9)
    await hide(page, false)
    await page.keyboard.press('Escape')
    await expect(result(page)).toHaveValue('130')
    // With its time, so the team counts as unchanged.
    expect(await storedTeam(page)).toEqual(before)
  })

  test('leaves what Enter finished, and other changes', async ({ page, baseURL }) => {
    await open(page, baseURL, 'measures')
    await goal(page).fill('125')
    await goal(page).press('Enter')
    await goal(page).press('Escape')
    await expect(goal(page)).toHaveValue('125')
    await goal(page).fill('12')
    await goal(page).press('Escape')
    await expect(goal(page)).toHaveValue('125')

    // A click on a box saves the value and leaves its field in use. What the click changed stays.
    const box = page.getByRole('group', { name: solved.name }).getByRole('checkbox')
    await goal(page).fill('130')
    await box.check()
    expect((await storedTeam(page)).measures[0].goal).toBe(130)
    await expect(goal(page)).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(goal(page)).toHaveValue('125')
    await expect(box).toBeChecked()
    const { measures } = await storedTeam(page)
    expect([measures[0].goal, measures[1].countsVolume]).toEqual([125, true])
  })

  test('closes an explanation first', async ({ page, baseURL }) => {
    await open(page, baseURL, 'measures')
    await goal(page).selectText()
    await page.keyboard.type('9')
    await page.locator('.intro .term').first().click()
    const opened = page.locator('.explanation:popover-open')
    await expect(opened).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(opened).toHaveCount(0)
    await expect(goal(page)).toHaveValue('9')
    await page.keyboard.press('Escape')
    await expect(goal(page)).toHaveValue('120')
  })
})
