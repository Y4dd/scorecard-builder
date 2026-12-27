// Importing people from a CSV file or from pasted cells: the preview, what it refuses, and what it leads to.
import { readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { expect, type Page, test } from '@playwright/test'
import { compareCopy } from '../src/copy/compare.ts'
import { csvProblemLines, csvProblemText } from '../src/copy/csv.ts'
import { importCsvCopy as words } from '../src/copy/importCsv.ts'
import { measuresCopy } from '../src/copy/measures.ts'
import { peopleCopy } from '../src/copy/people.ts'
import { plansCopy } from '../src/copy/plans.ts'
import { teamCopy } from '../src/copy/team.ts'
import { sampleScenario } from '../src/data/sampleScenario.ts'
import { type CsvProblem, readCsv } from '../src/store/csv.ts'
import { TEAM_KEY } from '../src/store/saved.ts'
import type { ActualPlan, Scenario } from '../src/types.ts'
import { badCsvs, buildScenario, goodCsv, largeTeam } from './fixtures.ts'
import {
  accessibilityProblems,
  enlarge,
  fontsReady,
  pickFile,
  placeScenario,
  readPayouts,
  sideways,
  typeInCell,
} from './helpers.ts'

const team = buildScenario(
  [
    ['Ada Moss', 100, 82, 4.7],
    ['Ben Hale', 110, null, 4],
  ],
  { name: 'North desk' },
)
const paid: ActualPlan = {
  id: 'paid',
  name: 'Paid last time',
  type: 'actual',
  payoutsCents: { 'person-1': 12_345, 'person-2': null },
}
const unpaid =
  'Without amounts in an “actual_payout” column, everyone is left out of both plans until you type them.'
/** The good file without its column of actual payouts. */
const withoutPaid = goodCsv
  .split('\n')
  .map((line) => line.split(',').toSpliced(3, 1).join(','))
  .join('\n')
const excel = (file: string) => readFileSync(`e2e/excel/${file}`)

const open = async (page: Page, baseURL: string | undefined, scenario = team) => {
  await placeScenario(page, baseURL as string, TEAM_KEY, scenario)
  await page.goto('./#people')
}
const stored = (page: Page) => page.evaluate((key) => localStorage.getItem(key), TEAM_KEY)
const storedTeam = async (page: Page): Promise<Scenario> => JSON.parse((await stored(page)) ?? '')
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const asked = (page: Page) => page.getByRole('dialog')
/** Picks a file, and waits for the window about it: reading the file takes a moment. */
const pick = async (page: Page, content: string | Buffer, name = 'team.csv') => {
  await pickFile(button(page, words.file), name, content)
  await expect(asked(page)).toBeVisible()
}
const paste = async (page: Page, text: string) => {
  await button(page, words.paste).click()
  await expect(page.getByLabel(words.cells)).toBeFocused()
  await page.getByLabel(words.cells).fill(text)
}
const field = (page: Page, label: string) => page.getByLabel(label, { exact: true })
/** The preview as shown: a list of cells per person, and then the sentences under them. */
const preview = (page: Page) =>
  page
    .getByRole('region', { name: words.preview })
    .locator('tbody')
    .evaluateAll((people) =>
      people.map((person) =>
        [...person.querySelectorAll('th, td')].map((cell) => cell.textContent),
      ),
    )
const listed = (page: Page) => asked(page).getByRole('listitem')
/** What the parser itself says about a text, for the team above. */
const problemsIn = (text: string): CsvProblem[] => {
  const read = readCsv(text, team.measures, () => 'id')
  return 'problems' in read ? read.problems : []
}

test('a file replaces everybody once its preview is confirmed, and Compare has the right payouts', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  await page.waitForLoadState('networkidle')
  const requests: string[] = []
  page.on('request', (request) => requests.push(request.url()))
  const before = await stored(page)

  await pick(page, goodCsv)
  await expect(asked(page)).toHaveAccessibleName('Replace 2 people with the 10 from team.csv?')
  await expect(asked(page)).toHaveAccessibleDescription(
    'Everyone in this team goes, with 5 results, and can’t be brought back unless you have a copy. The actual payouts go into a new plan, Current bonus.',
  )
  const shown = await preview(page)
  expect(shown).toHaveLength(10)
  expect(shown[0]).toEqual(['Tom Walsh', 'Support agent', '$500.00', '130', '62', '4.1', '$500.00'])
  await expect(asked(page).getByRole('columnheader')).toHaveText([
    words.name,
    words.role,
    words.bonus,
    'Tickets closedtickets',
    'Solved first time%',
    'Customer ratingrating',
    words.paid,
  ])
  await expect(button(page, 'Keep my people')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(asked(page)).toHaveCount(0)
  await expect(field(page, peopleCopy.nameField(1))).toHaveValue('Ada Moss')
  expect(await stored(page)).toBe(before)

  // The same file again.
  await pick(page, goodCsv)
  await button(page, 'Replace everyone').click()
  await expect(asked(page)).toHaveCount(0)
  await expect(page.locator('.people-grid tbody')).toHaveCount(10)
  const said = page.getByText(words.done(10))
  await expect(said).toBeFocused()
  await expect(page.getByRole('status').first()).toHaveText(teamCopy.saved)
  const after = await storedTeam(page)
  expect(after.performers.map(({ name }) => name)).toEqual(
    sampleScenario.performers.map(({ name }) => name),
  )
  expect(after.plans.slice(0, 2)).toEqual(team.plans)
  expect({ name: after.name, period: after.period, measures: after.measures }).toEqual({
    name: team.name,
    period: team.period,
    measures: team.measures,
  })

  // The table in docs/decisions/kickoff.md.
  await page.getByRole('link', { name: 'Compare', exact: true }).click()
  expect((await readPayouts(page)).map(([name, , a, b]) => [name, a, b])).toEqual([
    ['Priya Nair', '$0.00', '$440.00'],
    ['Luis Ortega', '$0.00', '$407.50'],
    ['Eva Lind', '$0.00', '$385.00'],
    ['Sam Okafor', '$0.00', '$0.00'],
    ['Alex Kim', '$0.00', '$0.00'],
    ['Noor Hassan', '$500.00', '$467.50'],
    ['Mei Tan', '$500.00', '$387.50'],
    ['Dana Reyes', '$500.00', '$285.00'],
    ['Tom Walsh', '$500.00', '$280.00'],
    ['Jordan Blake', '$500.00', '$0.00'],
    [compareCopy.cost, '$2,500.00', '$2,652.50'],
  ])
  await page.waitForLoadState('networkidle')
  expect(requests).toEqual([])
})

test('a file with a fault changes nothing, and says the row and the column', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  const before = await stored(page)
  for (const { rule, row, column, csv } of badCsvs) {
    await pick(page, csv)
    await expect(asked(page), rule).toHaveAccessibleName('team.csv can’t be used yet')
    await expect(listed(page), rule).toHaveCount(1)
    await expect(listed(page)).toContainText(`Row ${row}, ${column}: `)
    await expect(button(page, 'Replace everyone')).toHaveCount(0)
    await expect(asked(page).getByRole('table')).toHaveCount(0)
    await button(page, words.close).click()
    await expect(asked(page)).toHaveCount(0)
    // Or a browser wouldn't report the same file, once it is put right, as a change.
    await expect(page.locator('.import input[type="file"]')).toHaveValue('')
    expect(await stored(page), rule).toBe(before)
  }

  // Everything at once, and then the same file put right.
  const wrong = goodCsv
    .replace('Priya Nair', '')
    .replace('82,4.7', 'n/a,4.7')
    .replace('500,500,115', '-500,1.005,115')
  await pick(page, wrong)
  await expect(asked(page)).toHaveAccessibleDescription(/^4 things have to be put right first\./)
  await expect(listed(page)).toHaveText(problemsIn(wrong).map(csvProblemText))
  await pickFile(button(page, 'Choose a file'), 'team.csv', goodCsv)
  await expect(asked(page)).toHaveAccessibleName('Replace 2 people with the 10 from team.csv?')
  expect(await preview(page)).toHaveLength(10)
  expect(await stored(page)).toBe(before)

  // The same slip in every row, under the headings that this screen has.
  const ratings = goodCsv
    .replace('bonus_opportunity,actual_payout', 'Bonus opportunity,Actual payout')
    .replace(/,(\d(\.\d)?)$/gm, ',$1 stars')
  await page.keyboard.press('Escape')
  await pick(page, ratings)
  await expect(asked(page)).toHaveAccessibleDescription(/^10 things have to be put right first\./)
  await expect(listed(page)).toHaveText(csvProblemLines(problemsIn(ratings)))
  await expect(listed(page)).toHaveCount(3)
  await expect(listed(page).last()).toContainText('the same problem in 8 more rows (4, 5, ')

  // Not a table at all.
  await page.keyboard.press('Escape')
  await pick(page, excel('unicode-text.txt'), 'people.xlsx')
  await expect(listed(page)).toHaveText([csvProblemText({ code: 'notText' })])
  await page.keyboard.press('Escape')
  await pick(page, '')
  await expect(listed(page)).toHaveText([csvProblemText({ code: 'noHeader', row: 1 })])
  await page.keyboard.press('Escape')
  await pick(page, Buffer.alloc(100 * 1024 + 1, 'a'))
  await expect(listed(page)).toHaveText([words.tooLarge])
})

const fromExcel = [
  ['Zoë Müller', 'Support agent', '$1,250.00', '1130', '62', '4.1', '$1,250.00'],
  ['José Núñez', 'Support agent (part time)', '$500.00', '100', '82', '4.7', '$0.00'],
  ['Siobhán O’Brien', 'Lead, evenings', '$1,000.50', '95', '70', '', ''],
  ['René "Ren" Dubé', 'Support agent', '$500.00', '122', '58', '3.9', '$500.00'],
]
/** The preview without the sentences. */
const figures = async (page: Page) => (await preview(page)).map((cells) => cells.slice(0, 7))

test('files that Excel saved are read, and whoever lacks a result is called Incomplete', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  for (const file of ['csv-utf8.csv', 'csv-plain.csv']) {
    await pick(page, excel(file), file)
    await expect(asked(page)).toHaveAccessibleDescription(/Of the new 4, 1 is Incomplete\./)
    expect(await figures(page), file).toEqual(fromExcel)
    const [zoe, , siobhan, rene] = await preview(page)
    // The goal is 120.
    expect(zoe[7]).toBe(
      'Tickets closed: 1130 is far past the goal of 120. Is it the right number, in the right column?',
    )
    expect(siobhan[7]).toBe(
      'Incomplete, so left out of both plans: no result for Customer rating. No amount for Current bonus, so left out when that plan is compared.',
    )
    expect(rene[7]).toContain('Solved first time: 58 is below the baseline of 60, so it scores 0.')
    await page.keyboard.press('Escape')
  }
  await pick(page, excel('csv-plain.csv'))
  await button(page, 'Replace everyone').click()
  await expect(field(page, peopleCopy.nameField(3))).toHaveValue('Siobhán O’Brien')
  await expect(field(page, `Siobhán O’Brien, ${peopleCopy.bonus}`)).toHaveValue('$1,000.50')
  await expect(page.locator('.people-grid tbody').nth(2).locator('.mark')).toContainText(
    'Incomplete',
  )
})

test('a decimal comma read as thousands gets a question, with the number as it was read', async ({
  page,
  baseURL,
}) => {
  const [tickets, solved, rating] = team.measures
  const minutes = { ...rating, name: 'Handling time', unit: 'minutes', baseline: 7, goal: 5.5 }
  await open(page, baseURL, { ...team, measures: [tickets, solved, minutes] })
  await pick(
    page,
    'name,role,bonus_opportunity,Tickets closed,Solved first time,Handling time\nAda Moss,,500,100,82,"5,875"\nBen Hale,,500,110,70,6.25',
  )
  const [ada, ben] = await preview(page)
  const question =
    'Handling time: 5875 is far above the baseline of 7, so it scores 0. Is it the right number, in the right column?'
  expect(ada.at(-1)).toBe(question)
  expect(ben.at(-1)).toBe('6.25')
  // It stops nothing, and the grid asks the same.
  await button(page, 'Replace everyone').click()
  await expect(page.locator('.people-grid tbody').first().locator('.mark')).toHaveText(question)
})

test('pasted cells are read as they are typed in, and can be put right there', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  const before = await stored(page)
  const cells = new TextDecoder('utf-16le').decode(excel('unicode-text.txt'))
  await paste(page, cells)
  await expect(asked(page)).toHaveAccessibleName(words.pasteTitle)
  // The names that the cells below have in their first row, apart from the one that can be left out.
  await expect(asked(page)).toHaveAccessibleDescription(
    /“name”, “role”, “bonus_opportunity”, “Tickets closed”, “Solved first time”, and “Customer rating”\.$/,
  )
  const status = asked(page).getByRole('status')
  await expect(status).toContainText('Replace 2 people with these 4?')
  expect(await figures(page)).toEqual(fromExcel)

  // As Google Sheets copies it, with a slip in it.
  const google = goodCsv.replaceAll(',', '\t')
  await field(page, words.cells).fill(google.replace('100\t82', '100\toops'))
  await expect(status).toContainText('These cells can’t be used yet One thing has to be put right')
  await expect(listed(page)).toHaveText([/^Row 3, Solved first time: “oops” isn’t a number/])
  await expect(button(page, 'Replace everyone')).toHaveCount(0)
  await field(page, words.cells).fill('')
  await expect(status).toBeEmpty()
  await field(page, words.cells).fill(google)
  await expect(status).toContainText('Replace 2 people with these 10?')
  expect(await stored(page)).toBe(before)
  await button(page, 'Replace everyone').click()
  await expect(page.getByText(words.done(10))).toBeFocused()
  expect((await storedTeam(page)).results).toHaveLength(30)
  // The window starts empty again.
  await button(page, words.paste).click()
  await expect(field(page, words.cells)).toHaveValue('')
})

test('several cells pasted into the grid open the window, and one cell stays in its field', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  const name = field(page, peopleCopy.nameField(2))
  // The clipboard itself belongs to whoever sits at this computer. True when the browser would paste.
  const pasteInto = (text: string) =>
    name.evaluate((input, text) => {
      const event = new Event('paste', { bubbles: true, cancelable: true })
      Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } })
      return input.dispatchEvent(event)
    }, text)
  for (const one of ['Bo Li', '500\r\n', 'two words\n']) expect(await pasteInto(one)).toBe(true)
  await expect(asked(page)).toHaveCount(0)

  await name.focus()
  expect(await pasteInto('Bo Li\r\nAna Souza\r\n')).toBe(false)
  await expect(listed(page)).toHaveText([csvProblemText({ code: 'noHeader', row: 1 })])
  await page.keyboard.press('Escape')
  await expect(name).toBeFocused()
  await expect(name).toHaveValue('Ben Hale')

  expect(await pasteInto(goodCsv.replaceAll(',', '\t'))).toBe(false)
  await button(page, 'Replace everyone').click()
  await expect(page.getByText(words.done(10))).toBeFocused()
  await expect(page.getByText(words.done(10))).toBeInViewport()
})

test('actual payouts fill the plan there is, or add one that Plans can put in the comparison', async ({
  page,
  baseURL,
}) => {
  const [threshold, scorecard] = team.plans
  await open(page, baseURL, {
    ...team,
    plans: [threshold, scorecard, paid],
    comparePlanIds: ['paid', scorecard.id],
  })
  await pick(page, goodCsv)
  await expect(asked(page)).toHaveAccessibleDescription(
    'Everyone in this team goes, with 5 results and 1 actual payout, and can’t be brought back unless you have a copy. The actual payouts go into the plan Paid last time.',
  )
  await button(page, 'Replace everyone').click()
  // It is compared already.
  await expect(page.getByRole('link', { name: words.toPlans })).toHaveCount(0)
  await expect(field(page, 'Priya Nair, Paid last time')).toHaveValue('$0')
  expect((await storedTeam(page)).plans).toHaveLength(3)

  // Without the column, the amounts of the people who go are gone too.
  await pick(page, withoutPaid)
  await expect(asked(page)).toHaveAccessibleDescription(
    /with 30 results and 10 actual payouts, .* Paid last time has no actual payouts after that\. Without amounts/,
  )
  await expect(asked(page).getByText(unpaid)).toBeVisible()
  await expect(asked(page).getByRole('columnheader', { name: words.paid })).toHaveCount(0)
  await expect(asked(page).getByText('No amount for')).toHaveCount(0)
  await page.keyboard.press('Escape')
})

test('a team that compares actual payouts is told in time that the column is missing', async ({
  page,
  baseURL,
}) => {
  const [threshold, scorecard] = team.plans
  const comparing = {
    ...team,
    plans: [threshold, scorecard, paid],
    comparePlanIds: ['paid', scorecard.id] as [string, string],
  }
  await open(page, baseURL, comparing)
  // Before anything is copied, and then with what was read. Never twice.
  await button(page, words.paste).click()
  await expect(asked(page).getByText(unpaid)).toBeVisible()
  const status = asked(page).getByRole('status')
  await expect(status).toBeEmpty()
  await field(page, words.cells).fill(withoutPaid.replaceAll(',', '\t'))
  await expect(status).toContainText(unpaid)
  await expect(asked(page).getByText(unpaid)).toHaveCount(1)
  await field(page, words.cells).fill(goodCsv.replaceAll(',', '\t'))
  await expect(status).toContainText('The actual payouts go into the plan Paid last time.')
  await expect(asked(page).getByText(unpaid)).toHaveCount(0)

  // It stops nothing, and the amounts can be typed afterwards.
  await field(page, words.cells).fill(withoutPaid.replaceAll(',', '\t'))
  await button(page, 'Replace everyone').click()
  await expect(page.getByText(words.done(10))).toBeFocused()
  await typeInCell(page, 'Priya Nair, Paid last time', '500')
  await expect
    .poll(async () => {
      const { plans, performers } = await storedTeam(page)
      const priya = performers.find(({ name }) => name === 'Priya Nair')?.id ?? ''
      return (plans[2] as ActualPlan).payoutsCents[priya]
    })
    .toBe(50_000)

  // The same team with that plan out of the comparison.
  await placeScenario(page, baseURL as string, TEAM_KEY, {
    ...comparing,
    comparePlanIds: [threshold.id, scorecard.id],
  })
  await page.reload()
  await button(page, words.paste).click()
  await expect(asked(page)).toBeVisible()
  await expect(asked(page).getByText('actual_payout')).toHaveCount(0)
  await field(page, words.cells).fill(withoutPaid.replaceAll(',', '\t'))
  await expect(status).toContainText('Paid last time has no actual payouts after that.')
  await expect(asked(page).getByText('actual_payout')).toHaveCount(0)
})

test('a plan that an import adds can be compared from the link beside it', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  await pick(page, goodCsv)
  await button(page, 'Replace everyone').click()
  await expect(page.getByText(words.done(10))).toContainText('Current bonus isn’t compared yet.')
  await page.getByRole('link', { name: words.toPlans }).click()
  await page.getByLabel(plansCopy.compared[0]).selectOption('Current bonus')
  await page.getByRole('link', { name: 'Compare', exact: true }).click()
  const payouts = await readPayouts(page)
  expect(payouts.at(-1)).toEqual([compareCopy.cost, '', '$2,500.00', '$2,652.50', '+$152.50'])
})

test('the template has this team’s columns, and is read again once it is filled in', async ({
  page,
  baseURL,
}, testInfo) => {
  const large = largeTeam(3)
  await open(page, baseURL, large)
  const file = page.waitForEvent('download')
  await button(page, words.template).click()
  const path = testInfo.outputPath('template.csv')
  await (await file).saveAs(path)
  // Playwright’s WebKit on Linux makes every space in it an underscore.
  expect((await file).suggestedFilename().replaceAll('_', ' ')).toMatch(
    /^Renewals, north region people \d{4}-\d\d-\d\d \d\d\.\d\d\.\d\d\.csv$/,
  )
  const template = await readFile(path, 'utf8')
  const names = large.measures.map(({ name }) => name).join(',')
  expect(template).toBe(`\uFEFFname,role,bonus_opportunity,actual_payout,${names}\r\n`)

  await pick(page, template)
  await expect(listed(page)).toHaveText([csvProblemText({ code: 'noPeople' })])
  await page.keyboard.press('Escape')
  await pick(page, `${template}Bo Li,Lead,"$1,500.00",,"120,000",25,-5,3,4.5\r\n`)
  await expect(asked(page)).toHaveAccessibleName('Replace 3 people with the 1 from team.csv?')
  // Without the column of actual payouts, because it is empty.
  expect(await preview(page)).toEqual([
    ['Bo Li', 'Lead', '$1,500.00', '120000', '25', '−5', '3', '4.5'],
  ])
})

test('everyone removed, an import adds people. A measure without a name has to get one first', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  await button(page, peopleCopy.removeAll).click()
  await asked(page).getByRole('button', { name: 'Remove everyone' }).click()
  await pick(page, goodCsv.split('\n').slice(0, 3).join('\n'))
  await expect(asked(page)).toHaveAccessibleName('Add 2 people from team.csv?')
  await expect(asked(page)).toHaveAccessibleDescription(/^The actual payouts go into a new plan/)
  await button(page, 'Add them').click()
  await expect(page.getByText(words.done(2))).toBeFocused()
  // It stays while they are changed, and goes with the last of them.
  await typeInCell(page, peopleCopy.nameField(1), 'Tom W.')
  await button(page, `${peopleCopy.remove} Tom W.`).click()
  await asked(page).getByRole('button', { name: 'Remove this person' }).click()
  await expect(page.getByText(words.done(2))).toBeVisible()
  await button(page, peopleCopy.removeAll).click()
  await asked(page).getByRole('button', { name: 'Remove this person' }).click()
  await expect(page.getByText(words.done(2))).toHaveCount(0)

  await page.getByRole('link', { name: 'Measures', exact: true }).click()
  await button(page, measuresCopy.add).click()
  await page.getByRole('link', { name: 'People', exact: true }).click()
  await pick(page, goodCsv)
  await expect(listed(page)).toHaveText([/Every measure needs a name\..*Measures screen/])
  await expect(button(page, 'Replace everyone')).toHaveCount(0)
})

test('in the window, all of a long preview can be reached by keyboard alone', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1024, height: 600 })
  await open(page, baseURL)
  await button(page, words.paste).press('Enter')
  await expect(field(page, words.cells)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(button(page, words.paste)).toBeFocused()
  await page.keyboard.press('Enter')
  const rows = Array.from({ length: 30 }, (_, i) => `Person no. ${i + 1}\tAgent\t500\t0\t90\t70\t4`)
  await field(page, words.cells).fill(
    [goodCsv.split('\n')[0].replaceAll(',', '\t'), ...rows].join('\n'),
  )
  const region = page.getByRole('region', { name: words.preview })
  await expect(asked(page).locator('.preview tbody')).toHaveCount(30)
  // The words and the buttons stay in view, and the preview scrolls.
  await expect(button(page, 'Replace everyone')).toBeInViewport({ ratio: 1 })
  await expect(asked(page).getByRole('heading')).toBeInViewport({ ratio: 1 })
  await page.keyboard.press('Tab')
  await expect(region).toBeFocused()
  await expect(asked(page).getByText('Person no. 30')).not.toBeInViewport()
  await page.keyboard.press('End')
  await expect(asked(page).getByText('Person no. 30')).toBeInViewport()
  await expect(asked(page).getByRole('columnheader', { name: words.role })).toBeInViewport()
  await page.keyboard.press('Tab')
  await expect(button(page, 'Keep my people')).toBeFocused()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await expect(page.locator('.people-grid tbody')).toHaveCount(30)
})

for (const width of [1280, 375, 320]) {
  test(`at ${width} pixels wide nothing is wrong or off the side, in any state`, async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width, height: 700 })
    await open(page, baseURL, largeTeam(3))
    await fontsReady(page)
    const { measures, performers } = largeTeam(10)
    const header = ['name,role,bonus_opportunity,actual_payout', ...measures.map((m) => m.name)]
    const row = (name: string, i: number) => `${name},Support agent,1500,${i * 100},90000,,5,3,3.9`
    const good = [header.join(','), ...performers.map(({ name }, i) => row(name, i))].join('\n')
    const fine = async (what: string) => {
      expect(await accessibilityProblems(page), what).toEqual([])
      expect(await sideways(page), what).toBe(0)
      const over = await asked(page).evaluateAll((all) =>
        all.map((dialog) => dialog.scrollWidth - dialog.clientWidth),
      )
      expect(
        over.filter((px) => px > 0),
        what,
      ).toEqual([])
    }
    await pick(page, good, 'renewals.csv')
    await fine('the preview')
    await enlarge(page)
    await button(page, 'Replace everyone').scrollIntoViewIfNeeded()
    expect(await sideways(page), 'the preview with large text').toBe(0)
    await expect(button(page, 'Replace everyone')).toBeInViewport({ ratio: 1 })
    await page.evaluate(() => document.documentElement.removeAttribute('style'))
    await page.keyboard.press('Escape')
    await pick(page, good.replaceAll('90000', 'x'.repeat(400)), `${'renewals'.repeat(20)}.csv`)
    await fine('the problems')
    await page.keyboard.press('Escape')
    await paste(page, good.replaceAll(',', '\t'))
    await fine('pasted cells')
    await button(page, 'Replace everyone').click()
    await expect(page.getByText(words.done(10))).toBeFocused()
    await fine('afterwards')
    await enlarge(page)
    expect(await sideways(page), 'afterwards with large text').toBe(0)
  })
}

test('a change in the grid that isn’t saved yet doesn’t stop an import', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL)
  await typeInCell(page, `Ada Moss, ${peopleCopy.bonus}`, 'abc')
  await expect(page.getByRole('status').first()).toContainText(teamCopy.notYet)
  await pick(page, goodCsv)
  await button(page, 'Replace everyone').click()
  await expect(page.getByRole('status').first()).toHaveText(teamCopy.saved)
  expect((await storedTeam(page)).performers).toHaveLength(10)
})
