// The person's own team: making it, saving it, and never losing it. The rules themselves are tested in
// src/store/saved.test.ts, this is what the page does with them in a real browser.
import { readFile } from 'node:fs/promises'
import { type BrowserContext, expect, type Page, test } from '@playwright/test'
import { appName, footerCopy, navCopy, privacy } from '../src/copy/app.ts'
import { compareCopy } from '../src/copy/compare.ts'
import { importCsvCopy } from '../src/copy/importCsv.ts'
import { leftoversCopy } from '../src/copy/leftovers.ts'
import { measuresCopy } from '../src/copy/measures.ts'
import { peopleCopy } from '../src/copy/people.ts'
import { plansCopy } from '../src/copy/plans.ts'
import { sourcesCopy } from '../src/copy/sources.ts'
import { summaryCopy } from '../src/copy/summary.ts'
import { teamCopy } from '../src/copy/team.ts'
import { sampleScenario } from '../src/data/sampleScenario.ts'
import { TEAM_KEY, UNREADABLE_KEY } from '../src/store/saved.ts'
import type { Scenario } from '../src/types.ts'
import { buildScenario } from './fixtures.ts'
import {
  accessibilityProblems,
  fontsReady,
  moveSlider,
  placeScenario,
  readCosts,
  readPayouts,
  typeInCell,
} from './helpers.ts'

const team = (name: string): Scenario => ({ ...sampleScenario, name })
const open = async (page: Page, baseURL: string | undefined, name = 'North desk') => {
  await placeScenario(page, baseURL as string, TEAM_KEY, team(name))
  await page.goto('./')
}
const stored = (page: Page) => page.evaluate((key) => localStorage.getItem(key), TEAM_KEY)
const storedName = async (page: Page) => JSON.parse((await stored(page)) ?? '{}').name
/** What was set aside, a list of texts. */
const aside = (page: Page) =>
  page.evaluate(
    (prefix) =>
      Object.entries(localStorage).flatMap(([key, text]) => (key.startsWith(prefix) ? text : [])),
    UNREADABLE_KEY,
  )

const line = (page: Page) => page.getByRole('region', { name: teamCopy.label })
const state = (page: Page) => line(page).getByRole('status')
const name = (page: Page) => page.getByLabel(teamCopy.name)
/** Types another name and leaves the field. */
const rename = (page: Page, text: string) => typeInCell(page, teamCopy.name, text)
const button = (page: Page, words: string) => page.getByRole('button', { name: words, exact: true })
const link = (page: Page, words: string) => page.getByRole('link', { name: words, exact: true })
const title = (page: Page) => page.locator('.result h2')
const question = (page: Page) => page.getByRole('dialog')
/** Those that show and don't edit. */
const { compare, scores, summary } = navCopy.screens
const SAMPLE_SCREENS = [compare, scores, summary]

/** Tries to close the page, and stays when the browser asks. Fails when it doesn't ask. */
async function stayWhenAsked(page: Page) {
  const asked = page.waitForEvent('dialog')
  await page.close({ runBeforeUnload: true })
  const dialog = await asked
  expect(dialog.type()).toBe('beforeunload')
  await dialog.dismiss()
}

test('a first visit shows the sample, with one way to go on and nothing stored', async ({
  page,
}) => {
  // The screens of an own team show the sample while there is none.
  for (const address of ['./', './#measures', './#people', './#plans', './#sample']) {
    await page.goto(address)
    await expect(title(page)).toHaveText(`${sampleScenario.name}${compareCopy.invented}`)
    await expect(button(page, teamCopy.makeMine)).toBeVisible()
    await expect(page.getByRole('navigation').getByRole('link')).toHaveText(SAMPLE_SCREENS)
    await expect(line(page)).toHaveCount(0)
  }
  await moveSlider(page, 'Tickets closed', 50)
  expect(await page.evaluate(() => localStorage.length)).toBe(0)
})

test('“Make this mine” starts a saved team that no longer calls itself invented', async ({
  page,
}) => {
  await page.goto('./')
  const payouts = await readPayouts(page)
  await button(page, teamCopy.makeMine).click()
  await expect(title(page)).toHaveText(teamCopy.newName)
  await expect(state(page)).toHaveText(teamCopy.saved)
  await expect(name(page)).toBeFocused()
  await expect(page.getByRole('note')).toHaveText(compareCopy.notice)
  expect(await stored(page)).not.toMatch(/invented/i)

  // Nor is the sample's minimum the team's. Without it, the figures are docs/decisions/kickoff.md's.
  await expect(page.locator('.result')).toContainText('5 people gain')
  await expect(page.locator('.result')).toContainText('5 people lose')
  expect((await readCosts(page))[1][1]).toBe('$3,145.00')
  await link(page, navCopy.screens.plans).click()
  const minimum = page.getByLabel(plansCopy.minimum, { exact: true })
  await expect(minimum).toHaveValue('')
  await minimum.fill('50')
  await link(page, compare).click()
  expect(await readPayouts(page)).toEqual(payouts)

  await rename(page, 'North desk')
  await expect(title(page)).toHaveText('North desk')
  // The sample's period isn't the team's, and nothing would say so.
  await expect(page.locator('.lead')).toContainText('If this period repeated')
  await expect(page.locator('.about')).toContainText('Not entered')
  const before = await stored(page)
  await page.reload()
  await expect(name(page)).toHaveValue('North desk')
  await expect(title(page)).toHaveText('North desk')
  expect(await stored(page)).toBe(before)
})

test('“Make this mine” gives the name the focus from another screen’s address too', async ({
  page,
}) => {
  await page.goto('./#people')
  await button(page, teamCopy.makeMine).click()
  await expect(title(page)).toHaveText(teamCopy.newName)
  await expect(name(page)).toBeFocused()
})

const [tom] = sampleScenario.performers
const type130 = (page: Page) => typeInCell(page, peopleCopy.field(tom, 1, 'Tickets closed'), '130')
for (const [who, change, screens, fillIn, words] of [
  [
    'one person',
    { results: sampleScenario.results.slice(1) },
    ['compare', 'summary'],
    type130,
    '1 person is left out of both plans and their costs. No result for Tickets closed: Tom Walsh.',
  ],
  ['everyone', { results: [] }, ['compare', 'summary'], type130, compareCopy.nobody],
  [
    'a team without people',
    { performers: [], results: [] },
    ['compare', 'scores', 'summary'],
    (page: Page) => button(page, peopleCopy.add).click(),
    compareCopy.noPeople,
  ],
] as const) {
  test(`what is missing for ${who} is said of the last version while the latest can’t be saved`, async ({
    page,
    baseURL,
  }) => {
    const mine: Scenario = { ...team('North desk'), ...structuredClone(change) } as Scenario
    await placeScenario(page, baseURL as string, TEAM_KEY, mine)
    await page.goto('./#people')
    // The name first, so what is filled in after it can't be saved.
    await rename(page, '')
    await fillIn(page)
    for (const screen of screens) {
      await link(page, navCopy.screens[screen]).click()
      const said = page.locator(`main.${screen} .left-out`)
      await expect(said).toContainText(`Not up to date: ${words}`)
      // It leads to where that is filled in by now.
      await expect(said.getByRole('link')).toHaveCount(0)
    }
  })
}

test('looking at the sample leaves the saved team as it is', async ({ page, baseURL }) => {
  await open(page, baseURL)
  const before = await stored(page)
  await link(page, teamCopy.lookAtSample).click()
  await expect(title(page)).toContainText(sampleScenario.name)
  await expect(page.getByRole('navigation').getByRole('link')).toHaveText(SAMPLE_SCREENS)
  await expect(line(page)).toHaveCount(0)
  await moveSlider(page, 'Tickets closed', 50)
  await page.getByLabel(compareCopy.hideNames).check()
  // The sources lead back to where they were opened from.
  await link(page, footerCopy.sources).click()
  await page.locator('main').getByRole('link', { name: footerCopy.back }).click()
  await expect(title(page)).toContainText(sampleScenario.name)
  await expect(page.getByRole('slider', { name: 'Tickets closed' })).toHaveValue('500')
  await page.reload()
  await expect(title(page)).toContainText(sampleScenario.name)
  await link(page, teamCopy.back).click()
  await expect(title(page)).toHaveText('North desk')
  await expect(page.getByRole('slider', { name: 'Tickets closed' })).toHaveValue('400')
  expect(await stored(page)).toBe(before)
})

test('“Make this mine” asks before it replaces a team', async ({ page, baseURL }) => {
  await open(page, baseURL)
  const before = await stored(page)
  await link(page, teamCopy.lookAtSample).click()
  const make = button(page, teamCopy.makeMine)
  const words = teamCopy.askReplace('North desk')

  // By keyboard, because Safari doesn't give a clicked button the focus.
  await make.press('Enter')
  await expect(question(page)).toHaveAccessibleName(words.title)
  await expect(button(page, words.no)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(question(page)).toHaveCount(0)
  await expect(make).toBeFocused()
  await make.click()
  await button(page, words.no).click()
  await expect(question(page)).toHaveCount(0)
  expect(await stored(page)).toBe(before)

  await make.click()
  await button(page, words.yes).click()
  await expect(title(page)).toHaveText(teamCopy.newName)
  await expect(name(page)).toBeFocused()
  expect(await storedName(page)).toBe(teamCopy.newName)
})

test('a team with a problem isn’t saved, says why, and asks before the page is left', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  await name(page).click()
  await name(page).press('End')
  for (const _ of 'North desk') await page.keyboard.press('Backspace')
  await expect(state(page)).toHaveText(
    `${teamCopy.notYet} ${teamCopy.stale} The team needs a name.`,
  )
  // The last name that was finished stays saved, not the "N" on the way, and Compare keeps to it.
  await expect(title(page)).toHaveText('North desk')
  expect(await storedName(page)).toBe('North desk')
  await stayWhenAsked(page)

  await page.keyboard.type('South desk')
  await expect(state(page)).toHaveText(teamCopy.saved)
  let asked = false
  page.on('dialog', async (dialog) => {
    asked = true
    await dialog.accept()
  })
  await page.reload()
  await expect(title(page)).toHaveText('South desk')
  expect(await storedName(page)).toBe('South desk')
  expect(asked).toBe(false)
})

test('figures without the latest changes say so, on every screen that shows them and on paper', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  const onScreen = state(page).getByText(teamCopy.stale)
  const onPaper = page.locator('.sheet').getByText(`${summaryCopy.stale} ${teamCopy.stale}`)
  await link(page, navCopy.screens.people).click()
  await button(page, peopleCopy.add).click()
  await link(page, navCopy.screens.plans).click()
  await page.getByLabel(plansCopy.threshold('tickets')).fill('100')
  await expect(state(page)).toContainText(teamCopy.notYet)
  await expect(onScreen).toHaveCount(0) // what is typed here is up to date
  for (const screen of SAMPLE_SCREENS) {
    await link(page, screen).click()
    await expect(onScreen).toBeVisible()
    await page.emulateMedia({ media: 'print' })
    await expect(onPaper).toBeVisible()
    await page.emulateMedia({ media: 'screen' })
  }
  expect(await accessibilityProblems(page)).toEqual([])
  await link(page, compare).click()
  await expect(page.locator('.compare .rule').first()).toContainText('110 or more')
  await link(page, teamCopy.lookAtSample).click()
  await expect(onPaper).toHaveCount(0)

  await link(page, teamCopy.back).click()
  await link(page, navCopy.screens.people).click()
  await button(page, `${peopleCopy.remove} Person 11`).click()
  await question(page).getByRole('button').last().click()
  await link(page, compare).click()
  await expect(page.locator('.compare .rule').first()).toContainText('100 or more')
  await expect(onScreen).toHaveCount(0)
  await expect(onPaper).toHaveCount(0)
})

test('with names hidden, what isn’t saved names nobody where nothing is typed in', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  const field = (place: number, column: string) =>
    page.getByLabel(peopleCopy.field(sampleScenario.performers[place - 1], place, column))
  const [, , rating] = sampleScenario.measures
  for (const [act, shown, hidden] of [
    [
      () => field(8, rating.name).fill('x'),
      'Dana Reyes, Customer rating: the result must be a number.',
      'A person, Customer rating: the result must be a number.',
    ],
    [
      () => page.getByLabel(peopleCopy.nameField(8)).fill('Tom Walsh'),
      'Two or more people are named Tom Walsh. Give each a name of its own. Then 1 more.',
      'Two or more people have the same name. Give each a name of its own. Then 1 more.',
    ],
  ] as [() => Promise<void>, string, string][]) {
    await page.goto('./#people')
    await act()
    await expect(state(page)).toHaveText(`${teamCopy.notYet} ${shown}`)
    await link(page, compare).click()
    await expect(state(page)).toContainText(shown)
    await page.getByRole('checkbox', { name: compareCopy.hideNames }).check()
    for (const screen of [...SAMPLE_SCREENS, compare, footerCopy.sources]) {
      await link(page, screen).click()
      await expect(state(page), screen).toContainText(hidden)
    }
    await link(page, navCopy.screens.people).click()
    await expect(state(page)).toHaveText(`${teamCopy.notYet} ${shown}`)
    await link(page, compare).click()
    await page.getByRole('checkbox', { name: compareCopy.hideNames }).uncheck()
  }
})

// Chrome's enhanced spell check sends what is typed in a field to Google.
test('no field that takes text is checked for spelling', async ({ page, baseURL }) => {
  await open(page, baseURL)
  const fields = page.locator('input[type="text"], input:not([type]), textarea')
  const { measures, people, plans } = navCopy.screens
  for (const screen of [compare, measures, people, plans]) {
    await link(page, screen).click()
    if (screen === people) await button(page, importCsvCopy.paste).click()
    await expect(fields.first()).toBeVisible()
    const checked = await fields.evaluateAll((all) =>
      all.filter((one) => one.getAttribute('spellcheck') !== 'false').map((one) => one.outerHTML),
    )
    expect(checked, screen).toEqual([])
    if (screen === people) await page.keyboard.press('Escape')
  }
})

test('leaving asks from the moment of the change, not a frame later', async ({ page, baseURL }) => {
  await open(page, baseURL)
  const asks = (text: string) =>
    name(page).evaluate((field, text) => {
      ;(field as HTMLInputElement).value = text
      field.dispatchEvent(new Event('input', { bubbles: true }))
      const leaving = new Event('beforeunload', { cancelable: true })
      dispatchEvent(leaving)
      return leaving.defaultPrevented
    }, text)
  expect(await asks('')).toBe(true)
  expect(await asks('South desk')).toBe(false)
})

test('a full storage says so until a save works, and loses nothing on the page', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  const before = await stored(page)
  await page.evaluate(() => {
    // As another site of the account could.
    let size = 2 ** 22
    while (size >= 1) {
      try {
        localStorage.setItem(`other-${size}-${localStorage.length}`, 'x'.repeat(size))
      } catch {
        size /= 2
      }
    }
  })
  const long = 'North desk in the new building'
  await rename(page, long)
  await expect(state(page)).toHaveText(`${teamCopy.notSaved} ${teamCopy.failed}`)
  await expect(title(page)).toHaveText(long)
  await button(page, teamCopy.retry).click()
  await expect(state(page)).toContainText(teamCopy.notSaved)
  expect(await stored(page)).toBe(before)

  await page.evaluate(() => {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('other-')) localStorage.removeItem(key)
    }
  })
  await button(page, teamCopy.retry).click()
  await expect(state(page)).toHaveText(teamCopy.saved)
  expect(await storedName(page)).toBe(long)
})

test('with storage blocked, the team works on the page and says that it isn’t saved', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('The operation is insecure.', 'SecurityError')
      },
    })
  })
  await page.goto('./')
  await expect(title(page)).toContainText(sampleScenario.name)
  await button(page, teamCopy.makeMine).click()
  await expect(state(page)).toHaveText(`${teamCopy.notSaved} ${teamCopy.failed}`)
  await rename(page, 'North desk')
  await expect(title(page)).toHaveText('North desk')
  await expect(state(page)).toContainText(teamCopy.notSaved)
  await stayWhenAsked(page)
})

for (const [what, text, newer] of [
  ['data that can’t be read', '{"schemaVersion":1,"name":"Nørth', false],
  ['a newer version', ` ${JSON.stringify({ ...team('Nørth'), schemaVersion: 99 })}\n`, true],
] as const) {
  test(`${what} is kept byte for byte, and can be downloaded`, async ({ page }, testInfo) => {
    await page.goto('./')
    await page.evaluate(([key, text]) => localStorage.setItem(key, text), [TEAM_KEY, text])
    await page.reload()
    await expect(page.locator('.unreadable p')).toHaveText(
      teamCopy.unreadable({ key: TEAM_KEY, text, newer }),
    )
    const download = async () => {
      const file = page.waitForEvent('download')
      await button(page, teamCopy.download).click()
      const path = testInfo.outputPath('unreadable.json')
      await (await file).saveAs(path)
      return readFile(path, 'utf8')
    }
    expect(await download()).toBe(text)
    expect([await stored(page), await aside(page)]).toEqual([text, []])

    // Nothing is replaced, so this doesn't ask.
    await button(page, teamCopy.makeMine).click()
    await expect(state(page)).toHaveText(teamCopy.saved)
    expect(await aside(page)).toEqual([text])
    await page.reload()
    await expect(title(page)).toHaveText(teamCopy.newName)
    await expect(page.locator('.unreadable p')).toContainText('was set aside on')
    expect(await download()).toBe(text)

    await button(page, teamCopy.delete).click()
    await button(page, teamCopy.askDelete.no).click()
    expect(await aside(page)).toEqual([text])
    await button(page, teamCopy.delete).click()
    await question(page).getByRole('button', { name: teamCopy.askDelete.yes }).click()
    await expect(page.locator('.unreadable')).toHaveCount(0)
    expect(await aside(page)).toEqual([])
    expect(await storedName(page)).toBe(teamCopy.newName)
  })
}

test.describe('two tabs', () => {
  const twoTabs = async (page: Page, context: BrowserContext, baseURL: string | undefined) => {
    await open(page, baseURL)
    const other = await context.newPage()
    await other.goto('./')
    await expect(title(other)).toHaveText('North desk')
    return other
  }

  test('a tab with nothing unsaved shows what the other one saved', async ({
    page,
    context,
    baseURL,
  }) => {
    const other = await twoTabs(page, context, baseURL)
    await rename(other, 'From the other tab')
    await expect(title(page)).toHaveText('From the other tab')
    await expect(name(page)).toHaveValue('From the other tab')
    await expect(state(page)).toHaveText(teamCopy.saved)
  })

  for (const choice of ['keepThis', 'takeOther'] as const) {
    test(`a tab with unsaved changes asks which to keep: ${choice}`, async ({
      page,
      context,
      baseURL,
    }) => {
      const other = await twoTabs(page, context, baseURL)
      await name(page).fill('')
      await rename(other, 'From the other tab')
      await expect(state(page)).toHaveText(
        `${teamCopy.notSaved} ${teamCopy.staleToo} ${teamCopy.conflict}`,
      )
      // Not even a valid change is saved before the answer.
      await rename(page, 'From this tab')
      await expect(state(page)).toContainText(teamCopy.conflict)
      expect(await storedName(page)).toBe('From the other tab')

      await button(page, teamCopy[choice]).click()
      const kept = choice === 'keepThis' ? 'From this tab' : 'From the other tab'
      await expect(state(page)).toHaveText(teamCopy.saved)
      for (const tab of [page, other]) {
        await expect(title(tab)).toHaveText(kept)
        expect(await storedName(tab)).toBe(kept)
      }
    })
  }
})

test('on a laptop, two reasons why a team isn’t saved move nothing below them', async ({
  page,
  context,
  baseURL,
}) => {
  await open(page, baseURL)
  const tops = async () => {
    const tops = []
    for (const width of [1100, 1366]) {
      await page.setViewportSize({ width, height: 650 })
      tops.push((await page.locator('main.compare').boundingBox())?.y)
    }
    return tops
  }
  const saved = await tops()

  await page.evaluate(() => {
    const { setItem } = Storage.prototype
    Object.assign(window, { makeRoom: () => Object.assign(Storage.prototype, { setItem }) })
    Storage.prototype.setItem = () => {
      throw new DOMException('Full', 'QuotaExceededError')
    }
  })
  await rename(page, 'South desk')
  await expect(state(page)).toHaveText(`${teamCopy.notSaved} ${teamCopy.failed}`)
  await name(page).fill('')
  await expect(state(page)).toHaveText(
    `${teamCopy.notSaved} ${teamCopy.staleToo} ${teamCopy.failed}`,
  )
  expect(await tops(), 'no room, and no name').toEqual(saved)

  await page.evaluate(() => (window as unknown as { makeRoom: () => void }).makeRoom())
  const other = await context.newPage()
  await other.goto('./')
  await rename(other, 'From the other tab')
  await expect(state(page)).toHaveText(
    `${teamCopy.notSaved} ${teamCopy.staleToo} ${teamCopy.conflict}`,
  )
  expect(await tops(), 'another tab, and no name').toEqual(saved)
})

test('a button that leaves with its message hands the focus on', async ({
  page,
  context,
  baseURL,
}) => {
  await open(page, baseURL)
  await page.evaluate(
    (key) => localStorage.setItem(`${key}2026-12-26T09:00:00.000Z`, '{'),
    UNREADABLE_KEY,
  )
  await page.reload()
  await button(page, teamCopy.delete).press('Enter')
  await question(page).getByRole('button', { name: teamCopy.askDelete.yes }).press('Enter')
  await expect(page.locator('.unreadable')).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()

  await page.evaluate(() => {
    const { setItem } = Storage.prototype
    Object.assign(window, { makeRoom: () => Object.assign(Storage.prototype, { setItem }) })
    Storage.prototype.setItem = () => {
      throw new DOMException('Full', 'QuotaExceededError')
    }
  })
  await rename(page, 'South desk')
  const retry = button(page, teamCopy.retry)
  await retry.press('Enter')
  // Still full, so the button stays and keeps the focus.
  await expect(state(page)).toContainText(teamCopy.failed)
  await expect(retry).toBeFocused()
  await page.evaluate(() => (window as unknown as { makeRoom: () => void }).makeRoom())
  await retry.press('Enter')
  await expect(state(page)).toHaveText(teamCopy.saved)
  await expect(state(page)).toBeFocused()

  const other = await context.newPage()
  await other.goto('./')
  for (const choice of ['keepThis', 'takeOther'] as const) {
    await name(page).fill('')
    await rename(other, `Before ${choice}`)
    await button(page, teamCopy[choice]).press('Enter')
    await expect(state(page)).not.toContainText(teamCopy.conflict)
    await expect(state(page)).toBeFocused()
  }

  // A version this page can't read leaves no team, and on the sources no other screen takes over.
  await link(page, footerCopy.sources).press('Enter')
  // The screen takes the focus when it opens, and with it a key that comes too early.
  await expect(page.getByRole('heading', { level: 2 }).first()).toBeFocused()
  await name(page).fill('')
  await other.evaluate(
    ([key, text]) => localStorage.setItem(key, text),
    [TEAM_KEY, JSON.stringify({ ...team('South desk'), schemaVersion: 99 })],
  )
  await button(page, teamCopy.takeOther).press('Enter')
  await expect(line(page)).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
})

test('each screen has an address, a marked link, a title and the focus', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  const nav = page.getByRole('navigation')
  const { compare, ...editors } = navCopy.screens
  await expect(nav.getByRole('link')).toHaveText(Object.values(navCopy.screens))
  await expect(nav.locator('[aria-current]')).toHaveText(compare)
  for (const [screen, words] of Object.entries(editors)) {
    await nav.getByRole('link', { name: words }).click()
    await expect(page.getByRole('heading', { level: 2, name: words })).toBeFocused()
    await expect(page).toHaveTitle(`${words} · ${appName}`)
    await expect(title(page)).toBeHidden()
    await expect(state(page)).toHaveText(teamCopy.saved)
    expect(page.url()).toBe(`${baseURL}#${screen}`)
    const current = nav.locator('[aria-current="page"]')
    await expect(current).toHaveText(words)
    // Marked without color too: the only link without a line under it.
    await expect(current).toHaveCSS('text-decoration-line', 'none')
    await expect(nav.locator('a:not([aria-current])').first()).toHaveCSS(
      'text-decoration-line',
      'underline',
    )
    await page.reload()
    await expect(page.getByRole('heading', { level: 2, name: words })).toBeVisible()
  }
  await nav.getByRole('link', { name: compare }).click()
  await expect(page).toHaveTitle(appName)
  // On the sources, no screen is marked.
  await link(page, footerCopy.sources).click()
  await expect(page.getByRole('heading', { name: sourcesCopy.title })).toBeFocused()
  await expect(nav.locator('[aria-current]')).toHaveCount(0)
})

test('the sample has a Summary of its own, and the sources lead back to the sample', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  await page.goto('./#sample-summary')
  await expect(page.getByRole('heading', { level: 2, name: summaryCopy.title })).toBeVisible()
  await expect(page.locator('.about')).toContainText(sampleScenario.name + compareCopy.invented)
  await expect(line(page)).toHaveCount(0)
  await page.goto('./#sources')
  await link(page, footerCopy.back).last().click()
  await expect(title(page)).toContainText(sampleScenario.name)
  // The own team's is its own.
  await page.goto('./#summary')
  await expect(page.locator('.about')).toContainText('North desk')
  await link(page, footerCopy.back).click()
  await expect(title(page)).toHaveText('North desk')
  // Without a team, its address shows the sample's.
  await page.evaluate(() => localStorage.clear())
  await page.goto('./#summary')
  await page.reload()
  await expect(page.locator('.about')).toContainText(sampleScenario.name)
  await expect(page.getByRole('navigation').locator('[aria-current]')).toHaveText(summaryCopy.title)
})

test('from another screen, the comparison is as it was left', async ({ page, baseURL }) => {
  await open(page, baseURL)
  await moveSlider(page, 'Tickets closed', 50)
  await button(page, 'Mei Tan').click()
  await page.getByLabel(compareCopy.hideNames).check()
  const payouts = await readPayouts(page)
  await page.evaluate(() => scrollTo(0, 300))
  await page.evaluate(() => {
    location.hash = 'people'
  })
  await expect(title(page)).toBeHidden()
  await page.goBack()
  await expect(title(page)).toHaveText('North desk')
  expect(await readPayouts(page)).toEqual(payouts)
  await expect(page.locator('.working')).toHaveCount(1)
  await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(300)
})

test('a screen asked for the moment the page is there is not missed', async ({ page, baseURL }) => {
  // The page is drawn by then, and its next frame is still to come.
  await page.addInitScript(() =>
    addEventListener('DOMContentLoaded', () => {
      location.hash = 'people'
    }),
  )
  await open(page, baseURL)
  await expect(page.getByRole('heading', { name: peopleCopy.title })).toBeVisible()
})

test('a screen leads back to the own team, even after a look at the sample', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  await link(page, navCopy.screens.people).click()
  await link(page, teamCopy.lookAtSample).click()
  await expect(title(page)).toContainText(sampleScenario.name)
  await page.goBack()
  await expect(title(page)).toBeHidden()
  await link(page, footerCopy.back).click()
  await expect(title(page)).toHaveText('North desk')
})

test('the sources lead back to the team whose screen led there', async ({ page, baseURL }) => {
  await open(page, baseURL)
  const toSources = page.getByRole('main').getByRole('link', { name: sourcesCopy.title })
  // The sample was the last comparison shown, but the own team's measures led here.
  await link(page, navCopy.screens.measures).click()
  await link(page, teamCopy.lookAtSample).click()
  await expect(title(page)).toContainText(sampleScenario.name)
  await page.goBack()
  await expect(page.getByRole('heading', { name: measuresCopy.title })).toBeFocused()
  await toSources.click()
  await expect(page.getByRole('heading', { name: sourcesCopy.title })).toBeFocused()
  await link(page, footerCopy.back).last().click()
  await expect(title(page)).toHaveText('North desk')

  // The other way round, with the sample's scores.
  await page.goto('./#sample-scores')
  await expect(link(page, teamCopy.back)).toBeVisible()
  await page.goto('./#sources')
  await link(page, footerCopy.back).last().click()
  await expect(title(page)).toContainText(sampleScenario.name)
})

test('new weights start the sliders again and leave the rest as it was', async ({
  page,
  context,
  baseURL,
}) => {
  await open(page, baseURL)
  const slider = page.getByRole('slider', { name: 'Tickets closed' })
  await expect(slider).toHaveValue('400')
  await button(page, 'Mei Tan').click()
  await moveSlider(page, 'Tickets closed', 50)
  await expect(slider).toHaveValue('500')

  const other = await context.newPage()
  await other.goto('./#sources')
  const [tickets, solved, rating] = sampleScenario.measures
  const save = (scenario: Scenario) =>
    other.evaluate(([key, text]) => localStorage.setItem(key, text), [
      TEAM_KEY,
      JSON.stringify(scenario),
    ] as const)
  const measures = [{ ...tickets, weightTenths: 200 }, { ...solved, weightTenths: 500 }, rating]
  await save({ ...team('North desk'), measures })
  await expect(slider).toHaveValue('200')
  await expect(page.locator('.working')).toHaveCount(1)
  // The old weights don't bring the old move back.
  await save(team('North desk'))
  await expect(slider).toHaveValue('400')
  await expect(page.locator('.working')).toHaveCount(1)

  // With one measure fewer, there is one slider fewer.
  const fewer = [
    { ...tickets, weightTenths: 600 },
    { ...solved, weightTenths: 400 },
  ]
  const results = sampleScenario.results.filter(({ measureId }) => measureId !== rating.id)
  await save({ ...team('North desk'), measures: fewer, results })
  await expect(page.getByRole('slider')).toHaveCount(2)
  await expect(slider).toHaveValue('600')
})

test('a saved team is compared with its own people and weights', async ({ page, baseURL }) => {
  const [tickets, solved, rating] = sampleScenario.measures
  const own = buildScenario([['Ada Moss', 100, 82, 4.7]], {
    name: 'North desk',
    measures: [{ ...tickets, weightTenths: 200 }, { ...solved, weightTenths: 500 }, rating],
  })
  await placeScenario(page, baseURL as string, TEAM_KEY, own)
  await page.goto('./')
  await expect(page.getByRole('slider', { name: 'Solved first time' })).toHaveValue('500')
  expect((await readPayouts(page)).map(([person]) => person)).toEqual([
    'Ada Moss',
    compareCopy.cost,
  ])
})

test('on paper, nothing is left of the shell', async ({ page, baseURL }) => {
  await open(page, baseURL)
  for (const address of ['./', './#summary', './#sample', './#sample-summary']) {
    await page.goto(address)
    await page.emulateMedia({ media: 'print' })
    await expect(page.locator('.sheet')).toBeVisible()
    for (const part of ['header', '.compare', '.team', '.toolbar', 'footer']) {
      for (const one of await page.locator(part).all()) await expect(one).toBeHidden()
    }
    await page.emulateMedia({ media: 'screen' })
  }
  // The other screens still say whose tool it is.
  await page.goto('./#plans')
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(line(page)).toBeHidden()
  await expect(page.getByRole('navigation')).toBeHidden()
  await expect(page.locator('.sheet')).toHaveCount(0)
})

for (const [width, isPhone] of [
  [1280, false],
  [375, true],
  [320, true],
] as const) {
  test(`at ${width} pixels wide, nothing is wrong with the shell or off the side`, async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width, height: 812 })
    const check = async (what: string) => {
      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(sideways, what).toBe(0)
      expect(await accessibilityProblems(page), what).toEqual([])
    }
    await open(page, baseURL, 'The support team for the north and the south of the country')
    await check('saved')
    if (!isPhone) {
      const cut = await name(page).evaluate((field) => field.scrollWidth - field.clientWidth)
      expect(cut, 'the name is whole').toBeLessThanOrEqual(0)
    }
    for (const words of Object.values(navCopy.screens)) {
      await page.getByRole('navigation').getByRole('link', { name: words }).click()
      await check(words)
    }
    const { height } = (await line(page).boundingBox()) ?? { height: 0 }
    await name(page).fill('')
    await expect(state(page)).toContainText(teamCopy.notYet)
    await check('a problem')
    if (!isPhone) {
      // The rest of the screen stays where it is when the message changes.
      expect((await line(page).boundingBox())?.height).toBe(height)
    }
    await page.evaluate(
      ([key, aside]) => {
        localStorage.setItem(key, 'garbage')
        localStorage.setItem(aside, 'more')
      },
      [TEAM_KEY, `${UNREADABLE_KEY}2026-12-26T12:00:00.000Z`],
    )
    page.once('dialog', (dialog) => dialog.accept())
    await page.reload()
    await expect(page.locator('.unreadable')).toHaveCount(2)
    await check('unreadable')
    await button(page, teamCopy.makeMine).click()
    await link(page, teamCopy.lookAtSample).click()
    await button(page, teamCopy.makeMine).click()
    await expect(question(page)).toBeVisible()
    await check('the question')
  })
}

test('however long the name is, the line under the header keeps its height', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  for (const width of [1280, 1024, 768]) {
    await page.setViewportSize({ width, height: 650 })
    await name(page).fill('Desk')
    const height = (await line(page).boundingBox())?.height
    await name(page).fill('A team with quite a long name, '.repeat(6))
    await expect(state(page)).toContainText(teamCopy.saved)
    expect((await line(page).boundingBox())?.height, `at ${width} pixels`).toBe(height)
  }
})

test('what is still the sample’s leaves out what is replaced by now, also while it can’t be saved', async ({
  page,
  baseURL,
}) => {
  const { results, measures } = sampleScenario
  await placeScenario(page, baseURL as string, TEAM_KEY, {
    ...team('North desk'),
    performers: [tom],
    results: results.filter(({ performerId }) => performerId === tom.id),
  })
  await page.goto('./')
  const still = page.locator('.leftovers')
  const parts = still.getByRole('link')
  const slider = page.getByRole('slider').first()
  const place = async () => (await slider.boundingBox())?.y
  await expect(parts).toHaveText(['the measures', '1 person', 'Plan A'])
  await fontsReady(page)
  const before = await place()

  // The team's name first, so nothing after it can be saved. It replaces nothing of the sample.
  await rename(page, '')
  await expect(state(page)).toContainText(teamCopy.stale)
  await expect(parts).toHaveText(['the measures', '1 person', 'Plan A'])
  expect(await place()).toBe(before)

  const { people, plans } = navCopy.screens
  const planA = page.locator('.plan').first()
  for (const [screen, change, left] of [
    [
      people,
      async () => {
        await typeInCell(page, peopleCopy.nameField(1), 'Ann Cole')
        await typeInCell(
          page,
          peopleCopy.field({ ...tom, name: 'Ann Cole' }, 1, 'Tickets closed'),
          '131',
        )
      },
      ['the measures', 'Plan A'],
    ],
    [
      navCopy.screens.measures,
      () => typeInCell(page.locator('.measure').first(), measuresCopy.name, 'Calls answered'),
      ['Plan A'],
    ],
    // It has to be called something in the link.
    [plans, () => typeInCell(planA, plansCopy.name, ''), ['a plan without a name']],
    [plans, () => typeInCell(planA, plansCopy.threshold(measures[0].unit), '111'), []],
  ] as const) {
    await link(page, screen).click()
    await change()
    await link(page, compare).click()
    await expect(state(page)).toContainText(teamCopy.stale)
    await expect(parts).toHaveText([...left])
  }
  await expect(still).toHaveCount(0)

  // The sheet still has the sample's figures, so it says whose they are.
  await link(page, summary).click()
  await expect(page.locator('.sheet .not-own')).toHaveText(
    'Not the team’s own yet: the measures, the name or results of 1 person, and Plan A, from this tool’s invented sample.',
  )
  await expect(page.locator('.sheet .stale')).toBeVisible()
})

test('what is still the sample’s is said on every screen that shows a result, and nowhere else', async ({
  page,
}) => {
  await page.goto('./')
  const still = line(page).getByText(leftoversCopy.still)
  await expect(still).toHaveCount(0)
  await button(page, teamCopy.makeMine).click()
  for (const screen of SAMPLE_SCREENS) {
    await link(page, screen).click()
    await expect(still).toBeVisible()
    await expect(line(page).getByRole('link', { name: '10 people' })).toHaveAttribute(
      'href',
      '#people',
    )
  }
  expect(await accessibilityProblems(page)).toEqual([])
  // Hidden names are nobody's, and the people are still the sample's.
  await page.getByRole('checkbox', { name: compareCopy.hideNames }).check()
  await expect(line(page).getByRole('link', { name: '10 people' })).toBeVisible()

  // On a screen to type in, it would come and go above the field in use.
  await link(page, navCopy.screens.measures).click()
  await expect(still).toHaveCount(0)
  await page.getByLabel(measuresCopy.goal).first().fill('125')
  await link(page, footerCopy.next(navCopy.screens.people)).click()
  await expect(page).toHaveURL(/#people$/)
  await link(page, footerCopy.next(navCopy.screens.plans)).click()
  await expect(page).toHaveURL(/#plans$/)
  await link(page, compare).click()
  await expect(line(page).getByRole('link', { name: 'the measures' })).toHaveCount(0)
  await expect(line(page).getByRole('link', { name: 'Plan A' })).toBeVisible()
})

test('every screen says once that nothing entered leaves the device, first beside “Make this mine”', async ({
  page,
}) => {
  const said = page.getByText(privacy, { exact: true })
  const header = page.locator('header')
  for (const width of [1024, 1366]) {
    await page.setViewportSize({ width, height: 650 })
    await page.goto('./')
    await fontsReady(page)
    await expect(header.getByText(privacy)).toBeVisible()
    // Without a second row above the comparison.
    expect((await header.boundingBox())?.height, `${width} wide`).toBe(56)
  }
  for (const screen of ['sample-scores', 'sample-summary', 'sources']) {
    await page.goto(`./#${screen}`)
    await expect(said).toHaveCount(1)
    await expect(said).toBeVisible()
  }
  await page.goto('./#sample')
  await button(page, teamCopy.makeMine).click()
  for (const screen of ['sample', 'sources', ...Object.keys(navCopy.screens)]) {
    await page.goto(`./#${screen}`)
    await expect(page.locator('footer').getByText(privacy)).toBeVisible()
    await expect(said).toHaveCount(1)
  }
})

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true })
  test('every button, menu and field is tall enough for a finger, and no word stretches its line', async ({
    page,
    baseURL,
  }) => {
    await open(page, baseURL)
    for (const screen of [...Object.keys(navCopy.screens), 'sample']) {
      await page.goto(`./#${screen}`)
      await expect(
        link(page, screen === 'sample' ? teamCopy.back : teamCopy.lookAtSample),
      ).toBeVisible()
      const heights = (selector: string) =>
        page
          .locator(selector)
          .evaluateAll((all) =>
            all
              .filter((one) => one.checkVisibility())
              .map((one) => Math.round(one.getBoundingClientRect().height)),
          )
      const controls = await heights(
        ':is(button:not(.term, .name-button), select, input[type="text"])',
      )
      expect(controls.length, screen).toBeGreaterThan(2)
      expect(Math.min(...controls), screen).toBeGreaterThanOrEqual(44)
      expect(Math.max(0, ...(await heights('.term'))), screen).toBeLessThan(30)
    }
    await button(page, teamCopy.makeMine).click()
    await expect(question(page)).toBeVisible() // or there would be no answers to measure
    for (const answer of await question(page).getByRole('button').all()) {
      expect((await answer.boundingBox())?.height).toBeGreaterThanOrEqual(44)
    }
  })
})
