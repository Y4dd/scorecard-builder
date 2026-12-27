// The goal of Phase 2, from start to end as a manager does it: from the sample to a team of twelve with its
// own measures, people, actual payouts and scorecard, and all of it again from a file in another browser.
// Each step by itself is tested in the spec of its screen.
import { readFile } from 'node:fs/promises'
import { expect, type Page, test } from '@playwright/test'
import { footerCopy, navCopy } from '../src/copy/app.ts'
import { compareCopy } from '../src/copy/compare.ts'
import { fileButtonsCopy } from '../src/copy/fileButtons.ts'
import { importCsvCopy } from '../src/copy/importCsv.ts'
import { leftoversCopy } from '../src/copy/leftovers.ts'
import { measuresCopy } from '../src/copy/measures.ts'
import { peopleCopy } from '../src/copy/people.ts'
import { plansCopy } from '../src/copy/plans.ts'
import { teamCopy } from '../src/copy/team.ts'
import { weightsCopy } from '../src/copy/weights.ts'
import { openEveryone, redoByHand } from './byHand.ts'
import { moveSlider, pickFile, readCosts, readPayouts, typeInCell } from './helpers.ts'

/** Name, unit, baseline, goal and weight. Fewer hours are better. */
const MEASURES = [
  ['Revenue from renewals', '$', '100,000', '250,000', '40%'],
  ['Renewed on time', '%', '70', '90', '20%'],
  ['Hours to first reply', 'hours', '24', '8', '20%'],
  ['Customer rating', 'of 5', '3.8', '4.6', '20%'],
] as const

/** Under the columns of the template: name, role, bonus opportunity, actual payout, then each result. */
const PEOPLE = [
  'Ana Souza,Account manager,"$2,000",1500,"$210,000",88%,9,4.5',
  'Bo Li,Account manager,"$2,000",2000,"$262,500",74%,16,4.1',
  'Chidi Obi,Account manager,"$2,000",0,"$96,000",92%,7,4.8',
  'Dora Kiss,Account manager,"$2,000",1500,"$188,000",81%,12,4.4',
  'Elif Kaya,Account manager,"$2,000",2000,"$251,000",69%,26,3.9',
  'Finn Berg,Senior account manager,"$2,500",2500,"$301,000",85%,11,4.3',
  'Grace Hall,Senior account manager,"$2,500",1250,"$172,000",90%,8,4.7',
  'Hugo Marin,Account manager,"$2,000",0,"$118,000",86%,10,4.6',
  'Ines Costa,Account manager,"$2,000",1500,"$199,000",87%,14,4.2',
  'Jun Park,Account manager,"$2,000",2000,"$244,000",78%,19,4',
  'Kofi Mensah,Account manager,"$2,000",0,"$131,000",94%,6,4.9',
  'Lena Vogel,Account manager,"$2,000",1500,"$205,000",83%,13,4.4',
]
const NAMES = PEOPLE.map((line) => line.slice(0, line.indexOf(',')))
const PAID = importCsvCopy.newPlan(1)
const CARD = 'Renewals scorecard'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true })
const asked = (page: Page) => page.getByRole('dialog')
const heading = (page: Page, name: string) => page.getByRole('heading', { name, exact: true })
const leftovers = (page: Page) => page.locator('.leftovers')

test('from the sample to an own team of twelve, compared, applied, and opened in another browser', async ({
  page,
  browser,
  baseURL,
}, testInfo) => {
  test.slow() // the whole path in one go
  await page.goto('./')
  await button(page, teamCopy.makeMine).click()
  await page.getByLabel(teamCopy.name).fill('Renewals team')

  // Compare says that this isn't the team's own result yet, and where to begin.
  await expect(leftovers(page).getByRole('link')).toHaveText([
    'the measures',
    '10 people',
    'Plan A',
  ])
  await link(page, 'the measures').click()
  await expect(heading(page, measuresCopy.title)).toBeFocused()

  // Over the sample's three, then one more.
  const rows = page.locator('.measure')
  for (const [i, [name, unit, baseline, goal, weight]] of MEASURES.entries()) {
    if (i === 3) await button(page, measuresCopy.add).click()
    await typeInCell(rows.nth(i), measuresCopy.name, name)
    await typeInCell(rows.nth(i), measuresCopy.unit, unit)
    await typeInCell(rows.nth(i), measuresCopy.baseline, baseline)
    await typeInCell(rows.nth(i), measuresCopy.goal, goal)
    await typeInCell(rows.nth(i), measuresCopy.weight, weight)
  }
  await expect(rows.nth(2)).toContainText('Lower is better')
  await expect(page.locator('.total')).toHaveText('The weights total 100%.')

  // The people come from the template, filled in with one mistake.
  await link(page, footerCopy.next(navCopy.screens.people)).click()
  await expect(heading(page, peopleCopy.title)).toBeFocused()
  const template = page.waitForEvent('download')
  await button(page, importCsvCopy.template).click()
  const templatePath = testInfo.outputPath('template.csv')
  await (await template).saveAs(templatePath)
  const file = `${await readFile(templatePath, 'utf8')}${PEOPLE.join('\r\n')}\r\n`
  await pickFile(button(page, importCsvCopy.file), 'team.csv', file.replace('87%', 'n/a'))
  await expect(asked(page)).toContainText('Row 10')
  await expect(asked(page)).toContainText('Renewed on time')
  await page.keyboard.press('Escape')
  await pickFile(button(page, importCsvCopy.file), 'team.csv', file)
  await expect(asked(page)).toHaveAccessibleName('Replace 10 people with the 12 from team.csv?')
  await button(page, 'Replace everyone').click()
  await expect(page.locator('.people-grid tbody')).toHaveCount(12)
  await typeInCell(page, peopleCopy.period, '2026-Q4')

  // Until the current plan is in the comparison, Compare still says whose rule Plan A is.
  await link(page, navCopy.screens.compare).click()
  await expect(leftovers(page)).toHaveText(
    `${leftoversCopy.still} Plan A. ${leftoversCopy.replace(1)}`,
  )
  await link(page, navCopy.screens.people).click()

  await link(page, footerCopy.next(navCopy.screens.plans)).click()
  await expect(heading(page, plansCopy.title)).toBeFocused()
  await button(page, plansCopy.add.scorecard).click()
  const card = page.locator('.plan').last()
  await typeInCell(card, plansCopy.name, CARD)
  await typeInCell(card, plansCopy.cap, '110')
  await typeInCell(card, plansCopy.minimum, '40')
  await page.getByLabel(plansCopy.compared[0]).selectOption({ label: PAID })
  await page.getByLabel(plansCopy.compared[1]).selectOption({ label: CARD })

  await link(page, footerCopy.back).click()
  await expect(leftovers(page)).toHaveCount(0)
  await expect(page.locator('.lead')).toContainText('If the fourth quarter of 2026 repeated')
  await moveSlider(page, 'Revenue from renewals', 55)
  await button(page, weightsCopy.apply).click()
  await expect(page.locator('#applied')).toHaveText(weightsCopy.applied)
  await openEveryone(page, 12)
  await redoByHand(page, NAMES)
  const [payouts, costs] = [await readPayouts(page), await readCosts(page)]
  expect(costs.map(([plan]) => plan)).toEqual([PAID, CARD])

  const copy = page.waitForEvent('download')
  await button(page, fileButtonsCopy.download).click()
  const copyPath = testInfo.outputPath('copy.json')
  await (await copy).saveAs(copyPath)

  // Another browser, which has never seen this team.
  const clean = await browser.newContext({ baseURL })
  try {
    const other = await clean.newPage()
    await other.goto('./')
    await pickFile(
      button(other, fileButtonsCopy.open),
      'copy.json',
      await readFile(copyPath, 'utf8'),
    )
    await button(other, 'Open it').click()
    await expect(heading(other, 'Renewals team')).toBeVisible()
    await expect(other.getByRole('note')).toHaveText(compareCopy.notice)
    expect(await readPayouts(other)).toEqual(payouts)
    expect(await readCosts(other)).toEqual(costs)
    await expect(other.getByRole('slider').first()).toHaveValue('550')
  } finally {
    await clean.close()
  }
})
