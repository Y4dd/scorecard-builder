// Downloading a copy of the team, opening a file, and the line that says where the team is kept.
import { readFile } from 'node:fs/promises'
import { expect, type Page, type TestInfo, test } from '@playwright/test'
import { navCopy } from '../src/copy/app.ts'
import { compareCopy } from '../src/copy/compare.ts'
import { fileButtonsCopy as words } from '../src/copy/fileButtons.ts'
import { peopleCopy } from '../src/copy/people.ts'
import { teamCopy } from '../src/copy/team.ts'
import { sampleScenario } from '../src/data/sampleScenario.ts'
import { COPY_KEY, TEAM_KEY } from '../src/store/saved.ts'
import type { Scenario } from '../src/types.ts'
import { buildScenario } from './fixtures.ts'
import {
  accessibilityProblems,
  enlarge,
  fontsReady,
  moveSlider,
  pickFile,
  placeScenario,
  readPayouts,
  sideways,
  typeInCell,
} from './helpers.ts'

const north: Scenario = { ...sampleScenario, name: 'North desk' }
/** Every kind of plan, blanks, and letters beyond English. */
const south = buildScenario(
  [
    ['Zoë Ünal', 130, 62, 4.1],
    ['李 小龙', null, 82, 4.7],
    ['Ana “Nita” Souza', 95.1234, 70, null],
  ],
  {
    name: 'South desk: día/noche',
    updatedAt: '2026-11-02T15:30:00.000Z',
    plans: [
      ...sampleScenario.plans,
      {
        id: 'paid',
        name: 'Paid',
        type: 'actual',
        payoutsCents: { 'person-1': 12_345, 'person-2': null },
      },
    ],
  },
)

const stored = (page: Page, key = TEAM_KEY) =>
  page.evaluate((key) => localStorage.getItem(key), key)
const storedTeam = async (page: Page) => JSON.parse((await stored(page)) ?? 'null')
const start = async (page: Page, baseURL: string | undefined, team = north) => {
  await placeScenario(page, baseURL as string, TEAM_KEY, team)
  await page.goto('./')
}

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true })
const title = (page: Page) => page.locator('.result h2')
const question = (page: Page) => page.getByRole('dialog')
const reminder = (page: Page) => page.locator('.files > p')
/** Picks a file, and waits for the window about it: reading the file takes a moment. */
const open = async (page: Page, text: string, name = 'team.json') => {
  await pickFile(button(page, words.open), name, text)
  await expect(question(page)).toBeVisible()
}

/** Downloads a copy, and gives the file's name and text. */
async function download(page: Page, testInfo: TestInfo) {
  const file = page.waitForEvent('download')
  await button(page, words.download).click()
  const path = testInfo.outputPath('copy.json')
  await (await file).saveAs(path)
  // Playwright's WebKit on Linux makes every space in a file's name an underscore.
  const name = (await file).suggestedFilename().replaceAll('_', ' ')
  return { name, text: await readFile(path, 'utf8') }
}

/** Storage as some browsers block it: even asking for it fails. */
const blockStorage = (page: Page) =>
  page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('The operation is insecure.', 'SecurityError')
      },
    })
  })

test('a downloaded team opens again identical, names included, and nothing is sent', async ({
  page,
  baseURL,
  browser,
}, testInfo) => {
  await start(page, baseURL, south)
  const payouts = await readPayouts(page)
  await page.getByLabel(compareCopy.hideNames).check()
  await expect(page.locator('.payouts')).not.toContainText('Zoë')
  await page.waitForLoadState('networkidle')
  const asked: string[] = []
  const listen = (page: Page) => page.on('request', (request) => asked.push(request.url()))
  listen(page)

  const { name, text } = await download(page, testInfo)
  expect(name).toMatch(/^South desk día noche \d{4}-\d\d-\d\d \d\d\.\d\d\.\d\d\.json$/)
  expect(JSON.parse(text)).toEqual(south)

  await expect(reminder(page)).toContainText('the copy you downloaded')
  expect(asked).toEqual([])
  await page.close()

  // In a browser that has never seen the team.
  page = await browser.newPage({ baseURL })
  await page.goto('./')
  await page.waitForLoadState('networkidle')
  listen(page)
  await open(page, text)
  await expect(question(page)).toHaveAccessibleName(`Open ${south.name}?`)
  await expect(question(page)).toContainText('3 people, 3 measures and 3 plans')
  expect(await stored(page)).toBeNull()
  await button(page, 'Open it').click()
  await expect(title(page)).toHaveText(south.name)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  expect(await storedTeam(page)).toEqual(south)
  expect(await readPayouts(page)).toEqual(payouts)
  await page.waitForLoadState('networkidle')
  expect(asked).toEqual([])
  await page.close()
})

test('a file that can’t be used changes nothing and says why', async ({ page, baseURL }) => {
  const [first, ...rest] = sampleScenario.measures
  const change = (changes: object) => JSON.stringify({ ...north, name: 'Bad', ...changes })
  const files: [text: string, why: RegExp][] = [
    [JSON.stringify(north).slice(0, -200), /isn’t a copy of a team, or only a part of one/],
    ['name,role\nTom Walsh,Support agent', /isn’t a copy of a team/],
    ['{"version": 3, "items": []}', /comes from another program/],
    [change({ schemaVersion: 99 }), /comes from a newer version of this page/],
    [change({ measures: [{ ...first, goal: '140' }, ...rest] }), /is damaged.*measure 1/],
    [change({ measures: rest }), /The weights total 60%\. They must total 100%\./],
    // A team, but far too large for one.
    [change({}) + ' '.repeat(5 * 1024 * 1024), /isn’t a copy of a team/],
  ]
  await start(page, baseURL)
  const before = await stored(page)
  for (const [text, why] of files) {
    await open(page, text, 'my file.json')
    await expect(question(page)).toHaveAccessibleName('This file can’t be used')
    await expect(question(page)).toHaveAccessibleDescription(why)
    await expect(question(page)).toContainText('my file.json')
    await button(page, 'Close').click()
    await expect(question(page)).toHaveCount(0)
    expect(await stored(page)).toBe(before)
    await expect(title(page)).toHaveText(north.name)
  }

  // Straight on to another file, in every engine.
  await open(page, 'garbage')
  await pickFile(button(page, 'Choose another file'), 'team.json', JSON.stringify(south))
  await expect(question(page)).toHaveAccessibleName(`Replace ${north.name}?`)
})

test('with nothing saved, a file that can’t be used leaves the sample and an empty storage', async ({
  page,
}) => {
  await page.goto('./')
  await open(page, 'garbage')
  await button(page, 'Close').click()
  await expect(title(page)).toContainText(sampleScenario.name)
  expect(await page.evaluate(() => localStorage.length)).toBe(0)
})

for (const address of ['./', './#people', './#sample']) {
  test(`opening a file asks before it replaces the team, from ${address}`, async ({
    page,
    baseURL,
  }) => {
    await placeScenario(page, baseURL as string, TEAM_KEY, north)
    await page.goto(address)
    const before = await stored(page)
    for (const leave of [
      () => page.keyboard.press('Escape'),
      () => button(page, teamCopy.askReplace('').no).click(),
    ]) {
      await open(page, JSON.stringify(south))
      await expect(question(page)).toHaveAccessibleName(`Replace ${north.name}?`)
      await expect(question(page)).toContainText(south.name)
      await expect(question(page)).toContainText('last changed on November 2, 2026')
      await leave()
      await expect(question(page)).toHaveCount(0)
      // Or a browser wouldn't report the same file, picked again, as a change. Playwright always does.
      await expect(page.locator('.files input[type="file"]')).toHaveValue('')
      expect(await stored(page)).toBe(before)
    }
    await open(page, JSON.stringify(south))
    await button(page, 'Replace it').click()
    await expect(title(page)).toHaveText(south.name)
    await expect(title(page)).toBeVisible()
    expect(await storedTeam(page)).toEqual(south)
  })
}

test('an opened team starts at its own weights and at the top, not where the last one was left', async ({
  page,
  baseURL,
}) => {
  await start(page, baseURL)
  await moveSlider(page, 'Tickets closed', 70)
  await page.evaluate(() => scrollTo(0, 300))
  await page.evaluate(() => {
    location.hash = 'people'
  })
  await expect(title(page)).toBeHidden()
  await open(page, JSON.stringify(south))
  await button(page, 'Replace it').click()
  await expect(title(page)).toBeVisible()
  await expect(title(page)).toHaveText(south.name)
  await expect(page.getByRole('slider', { name: 'Tickets closed' })).toHaveValue('400')
  // From its top, not from where the last team was left.
  expect(await page.evaluate(() => scrollY)).toBe(0)
})

test('on a phone, a team opened from the end of Compare shows from its top', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await start(page, baseURL)
  await button(page, words.open).scrollIntoViewIfNeeded()
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(500)
  await open(page, JSON.stringify(south))
  await button(page, 'Replace it').click()
  await expect(title(page)).toHaveText(south.name)
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
})

test('while a change isn’t saved, the copy has the last version that was', async ({
  page,
  baseURL,
}, testInfo) => {
  await start(page, baseURL)
  const asked: string[] = []
  page.on('dialog', async (dialog) => {
    asked.push(dialog.type())
    await dialog.accept()
  })
  await page.getByLabel(teamCopy.name).fill('')
  await expect(page.getByRole('status').first()).toContainText(teamCopy.notYet)
  const { text } = await download(page, testInfo)
  expect(JSON.parse(text)).toEqual(north)
  // The copy lacks the change on the page, and a download isn't leaving the page.
  await expect(reminder(page)).toContainText('It has changed since you downloaded a copy on')
  expect(asked).toEqual([])
  // Nor would the change survive another team, and the question says so.
  await open(page, JSON.stringify(south))
  await expect(question(page)).toHaveAccessibleName(`Replace ${north.name}?`)
  await expect(question(page)).toContainText('what isn’t saved yet is in no copy')
})

test('the words beside the button say what a copy leaves out, and move nothing', async ({
  page,
  baseURL,
}, testInfo) => {
  await start(page, baseURL)
  const out = 'A copy downloaded now leaves out your latest changes, which aren’t saved yet.'
  const [tom, priya] = north.performers
  /** How high the row is at every width that it has in a window of 480 to 1366 pixels. */
  const heights = () =>
    page.locator('.files').evaluate((row: HTMLElement) => {
      const all: number[] = []
      for (let width = 430; width <= 1040; width++) {
        row.style.flex = `0 0 ${width}px`
        all.push(row.getBoundingClientRect().height)
      }
      row.style.flex = ''
      return all
    })

  let copy = ''
  for (const last of ['no file', 'a download', 'a file that was opened']) {
    if (last === 'a download') copy = (await download(page, testInfo)).text
    if (last === 'a file that was opened') {
      await open(page, copy)
      await button(page, 'Replace it').click()
      await expect(reminder(page)).toContainText('in the file you opened')
    }
    await link(page, navCopy.screens.people).click()
    await fontsReady(page)
    await expect(reminder(page)).not.toContainText(out)
    await expect(button(page, words.download)).toHaveAccessibleDescription('')
    const before = await heights()

    // The first change since then, and it can't be saved.
    await typeInCell(page, peopleCopy.nameField(1), '')
    await expect(reminder(page)).toContainText(out)
    await expect(button(page, words.download)).toHaveAccessibleDescription(new RegExp(`^${out}`))
    expect(await heights(), `after ${last}, a change that can’t be saved`).toEqual(before)

    await typeInCell(page, peopleCopy.nameField(1), tom.name)
    await expect(reminder(page)).not.toContainText(out)
    expect(await heights(), `after ${last}, a change that is saved`).toEqual(before)
  }

  // What it says is so, and it goes on saying it after the download.
  await typeInCell(page, peopleCopy.nameField(1), '')
  await typeInCell(page, peopleCopy.field(priya, 2, 'Tickets closed'), '103')
  expect(JSON.parse((await download(page, testInfo)).text).results).toEqual(north.results)
  await expect(reminder(page)).toContainText(out)
  // On a phone, where the button is.
  await page.setViewportSize({ width: 375, height: 812 })
  await expect(page.locator('footer .files > p')).toContainText(out)
})

test('with storage blocked, a team can still be opened and downloaded', async ({
  page,
}, testInfo) => {
  await blockStorage(page)
  await page.goto('./')
  await open(page, JSON.stringify(south))
  await button(page, 'Open it').click()
  await expect(title(page)).toHaveText(south.name)
  await expect(reminder(page)).toContainText('This team is only on this page and in the file')
  await expect(reminder(page)).not.toContainText('Safari')
  await page.getByLabel(teamCopy.name).fill('West desk')
  await expect(reminder(page)).toContainText('It has changed since you opened its file on')
  const { text } = await download(page, testInfo)
  expect(JSON.parse(text)).toEqual({
    ...south,
    name: 'West desk',
    updatedAt: expect.stringMatching(/^2/),
  })
  await expect(reminder(page)).toContainText('and in the copy you downloaded on')
})

test('the reminder says when a copy was downloaded, and once that the team has changed', async ({
  page,
  baseURL,
  context,
}, testInfo) => {
  await start(page, baseURL)
  const other = await context.newPage()
  await other.goto('./')
  const none = words.backup(north, null, true, false)
  await expect(reminder(page)).toHaveText(none)
  expect(await stored(page, COPY_KEY)).toBeNull()

  await download(page, testInfo)
  const now = await reminder(page).textContent()
  expect(now).toContain('only in this browser and in the copy you downloaded on')
  await expect(reminder(other)).toHaveText(now as string)
  // Kept beside the team, never in it.
  expect(await storedTeam(page)).toEqual(north)
  await page.reload()
  await expect(reminder(page)).toHaveText(now as string)

  await typeInCell(page, teamCopy.name, 'North desk 2')
  await expect(reminder(other)).toContainText('It has changed since you downloaded a copy on')
  await expect(reminder(page)).toContainText('It has changed since you downloaded a copy on')
  const changed = await reminder(page).textContent()
  await typeInCell(page, teamCopy.name, 'North desk 3')
  await expect(page.getByRole('status').first()).toHaveText(teamCopy.saved)
  await expect(reminder(page)).toHaveText(changed as string)
  await page.reload()
  await expect(reminder(page)).toHaveText(changed as string)

  // Another team was never downloaded.
  await link(page, teamCopy.lookAtSample).click()
  await expect(reminder(page)).toHaveCount(0)
  await expect(button(page, words.download)).toHaveCount(0)
  await button(page, teamCopy.makeMine).click()
  await button(page, 'Replace it').click()
  await expect(reminder(page)).toHaveText(none)
})

test('a version that waits for an answer about another tab’s is only on its page', async ({
  page,
  baseURL,
  context,
}) => {
  await start(page, baseURL)
  const other = await context.newPage()
  await other.goto('./')
  await page.getByLabel(teamCopy.name).fill('')
  await typeInCell(other, teamCopy.name, 'From the other tab')
  await expect(page.getByRole('status').first()).toContainText(teamCopy.conflict)
  await expect(reminder(page)).toContainText('This team is only on this page')
  await expect(reminder(other)).toContainText('This team is only in this browser')
})

test('on a phone the file buttons come last, but not while the team is only on the page', async ({
  page,
  baseURL,
}, testInfo) => {
  await start(page, baseURL)
  const atTop = page.locator('.team .files')
  const last = page.locator('footer .files')
  await expect(atTop).toBeVisible()
  await expect(last).toHaveCount(0)
  await page.setViewportSize({ width: 375, height: 812 })
  await expect(last).toBeVisible()
  await expect(atTop).toHaveCount(0)
  expect((await download(page, testInfo)).name).toContain('North desk')
  await expect(last).toContainText('in the copy you downloaded')

  // What can't be saved can still be kept as a file, so that comes right after the words about it.
  await page.evaluate(() => {
    const real = Storage.prototype.setItem
    Object.assign(window, {
      makeRoom: () => {
        Storage.prototype.setItem = real
      },
    })
    Storage.prototype.setItem = () => {
      throw new DOMException('Full', 'QuotaExceededError')
    }
  })
  const name = page.getByLabel(teamCopy.name)
  await name.fill('North desk 2')
  await name.press('Enter')
  await expect(page.getByRole('status').first()).toContainText(teamCopy.notSaved)
  await expect(atTop).toContainText('This team is only on this page')
  await expect(last).toHaveCount(0)
  await expect(name).toBeFocused()
  await page.evaluate('makeRoom()')
  await name.fill('North desk 3')
  await name.press('Enter')
  await expect(last).toBeVisible()
  // A slip waits to be put right, and the browser still has the last version.
  await name.fill('')
  await expect(page.getByRole('status').first()).toContainText(teamCopy.notYet)
  await expect(last).toBeVisible()

  await page.goto('./#sample')
  await expect(page.locator('.files')).toHaveCount(1)
  await expect(page.locator('header .files')).toBeVisible()
})

for (const width of [1366, 375, 320]) {
  test(`at ${width} pixels wide, nothing is wrong with the file buttons or off the side`, async ({
    page,
    baseURL,
  }, testInfo) => {
    await page.setViewportSize({ width, height: 650 })
    const check = async (what: string) => {
      expect(await sideways(page), what).toBe(0)
      expect(await accessibilityProblems(page), what).toEqual([])
    }
    const long = { ...south, name: 'A team with quite a long name '.repeat(4) }
    await page.goto('./')
    // One line in the header, as before there was a file to open.
    const band = await page.locator('header').boundingBox()
    if (width > 900) expect(band?.height).toBe(56)
    await open(page, 'garbage', `${'a-long-file-name'.repeat(8)}.json`)
    await check('a file that can’t be used')
    await button(page, 'Close').click()
    await start(page, baseURL, long)
    const height = async () => (await page.locator('.team').boundingBox())?.height
    const before = await height()
    await download(page, testInfo)
    await check('downloaded')
    if (width > 900) expect(await height()).toBe(before)
    await page.getByLabel(teamCopy.name).fill('North desk')
    await expect(reminder(page)).toContainText('changed since')
    if (width > 900) expect(await height()).toBe(before)
    await open(page, JSON.stringify(long))
    await check('the question')
    // Only the lines under the header, the file buttons and their question, because on a phone the line
    // beside Apply still runs off the side with large text.
    const past = () =>
      page.locator(':is(.team, .files) *').evaluateAll((parts) => {
        const ends = parts.map((el) => el.getBoundingClientRect().right)
        return Math.max(...ends) - document.documentElement.clientWidth
      })
    await enlarge(page)
    expect(await past(), 'with large text').toBeLessThanOrEqual(0)
    const answers = await question(page).getByRole('button').all()
    for (const answer of answers) await answer.scrollIntoViewIfNeeded()
    await answers[1].click()
    await expect(reminder(page)).toContainText('the file you opened')
    expect(await past(), 'with large text, opened').toBeLessThanOrEqual(0)
  })
}
