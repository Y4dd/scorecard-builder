// The one-page Summary: the same figures as Compare, on the screen and on paper. How it falls on pages is
// in print.spec.ts.
import { expect, type Page, test } from '@playwright/test'
import { compareCopy } from '../src/copy/compare.ts'
import { peopleCopy } from '../src/copy/people.ts'
import { plansCopy } from '../src/copy/plans.ts'
import { summaryCopy } from '../src/copy/summary.ts'
import { teamCopy } from '../src/copy/team.ts'
import { weightsCopy } from '../src/copy/weights.ts'
import { sampleScenario } from '../src/data/sampleScenario.ts'
import { TEAM_KEY } from '../src/store/saved.ts'
import type { Scenario } from '../src/types.ts'
import { fullTeam } from './fixtures.ts'
import {
  accessibilityProblems,
  enlarge,
  fontsReady,
  moveSlider,
  placeScenario,
  sideways,
  typeInCell,
} from './helpers.ts'

const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true })
const toSummary = async (page: Page) => {
  await link(page, summaryCopy.title).click()
  await expect(page.getByRole('heading', { level: 2, name: summaryCopy.title })).toBeFocused()
}
const toCompare = (page: Page) => page.getByRole('navigation').getByRole('link').first().click()
const whatIf = (page: Page) => page.locator('.what-if')

/** Every figure that both screens have, read from one of them. */
const figures = (page: Page, screen: 'compare' | 'summary') =>
  page.locator(`main.${screen}`).evaluate((main, screen) => {
    const texts = (selector: string) =>
      [...main.querySelectorAll(selector)].map((el) => el.textContent)
    const table = screen === 'compare' ? '.payouts' : '.pay'
    return {
      people: [...main.querySelectorAll(`${table} :is(tbody tr:first-child, tfoot tr)`)].map(
        (row) => [...row.children].map((cell) => cell.textContent),
      ),
      costs: texts('.costs tbody :is(th, td)'),
      // Without the reason beside Compare's largest loss, which is in the Summary's table.
      counts: [...main.querySelectorAll('.result li, .outcome li')].map((one) =>
        [...one.childNodes]
          .filter((part) => !(part instanceof Element && part.matches('.why')))
          .map((part) => part.textContent)
          .join(''),
      ),
      weights: texts(screen === 'compare' ? '.weight span' : '.basis td:last-child'),
      rules: texts('.rule'),
      leftOut: texts('.left-out strong, .left-out span'),
      notice: texts('.notice'),
    }
  }, screen)

for (const [what, team, slider] of [
  ['the sample', null, 'Solved first time'],
  ['an own team', fullTeam(10), 'Net promoter score'],
] as [string, Scenario | null, string][]) {
  test(`every figure of ${what} equals Compare’s, also with weights that aren’t its own`, async ({
    page,
    baseURL,
  }) => {
    if (team) await placeScenario(page, baseURL as string, TEAM_KEY, team)
    await page.goto('./')
    const same = async () => {
      const compared = await figures(page, 'compare')
      expect(compared.people).toHaveLength(11)
      expect(compared.costs).toHaveLength(8)
      const shown = await figures(page, 'summary')
      expect({ ...shown, counts: shown.counts.sort() }).toEqual({
        ...compared,
        counts: compared.counts.sort(),
      })
    }
    await same()
    await expect(whatIf(page)).toHaveCount(0)
    await toSummary(page)
    await same()
    await expect(page.getByRole('columnheader', { name: 'Weight', exact: true })).toBeVisible()

    await toCompare(page)
    await moveSlider(page, slider, 63)
    await toSummary(page)
    await same()
    await expect(whatIf(page)).toHaveText(`${summaryCopy.whatIf} ${summaryCopy.whatIfText}`)
    await expect(page.getByRole('columnheader', { name: summaryCopy.whatIfWeight })).toBeVisible()

    // Everyone who loses has a reason, and nobody else.
    const reasons = await page
      .locator('.pay tbody')
      .evaluateAll((all) =>
        all.map((one) => [one.querySelector('td:last-child')?.textContent, one.children.length]),
      )
    for (const [difference, rows] of reasons) {
      expect(rows).toBe(String(difference).startsWith('−') ? 2 : 1)
    }

    // Once they are the team's own, or put back, it is no what-if.
    await toCompare(page)
    await page.getByRole('button', { name: team ? weightsCopy.apply : weightsCopy.reset }).click()
    await toSummary(page)
    await expect(whatIf(page)).toHaveCount(0)
    await same()
  })
}

test('each reason of the sample takes one line on paper', async ({ page }) => {
  await page.goto('./')
  await fontsReady(page)
  await page.emulateMedia({ media: 'print' })
  // As wide as Letter and A4 are between their margins.
  for (const width of [725, 703]) {
    await page.setViewportSize({ width, height: 965 })
    const heights = await page
      .locator('.sheet .mark p')
      .evaluateAll((all) => all.map((one) => one.getBoundingClientRect().height))
    expect(heights).toHaveLength(5)
    expect(Math.max(...heights)).toBeLessThan(20)
  }
})

test('its first sentence counts the measures that the weights in use leave', async ({ page }) => {
  await page.goto('./')
  await moveSlider(page, 'Tickets closed', 100)
  await expect(page.locator('.compare .lead')).toContainText('a scorecard of 3 measures')
  await toSummary(page)
  await expect(page.locator('.outcome')).toContainText('a scorecard of 1 measure (Plan B)')
  await expect(page.locator('.basis td:last-child')).toHaveText(['100%', '0%', '0%'])
})

test('paper has the Summary in place of Compare, with the notice', async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('main.summary')).toBeHidden()
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('main.compare')).toBeHidden()
  await expect(page.locator('.sheet')).toBeVisible()
  await expect(page.getByRole('note')).toHaveText(compareCopy.notice)
  await expect(page.getByRole('note')).toBeVisible()
})

test('it says what isn’t the team’s own yet, also on paper and with names hidden', async ({
  page,
  baseURL,
}) => {
  const [planA, planB] = sampleScenario.plans
  const line = page.locator('.sheet .not-own')
  await page.goto('./#sample-summary')
  await expect(page.locator('.sheet')).toBeVisible()
  await expect(line).toHaveCount(0) // the box with the team says that all of it is invented

  // Everyone has a result of their own, but still the sample's name.
  const results = sampleScenario.results.map((one) => ({ ...one, value: one.value + 1 }))
  const measures = sampleScenario.measures.map((one) => ({ ...one, unit: '', cap: 130, goal: 150 }))
  const own = { ...sampleScenario, name: 'North desk', measures, results }
  await placeScenario(page, baseURL as string, TEAM_KEY, own)
  await page.goto('./')
  await page.getByLabel(compareCopy.hideNames).check()
  await page.emulateMedia({ media: 'print' })
  await expect(line).toBeVisible()
  await expect(line).toHaveText(
    'Not the team’s own yet: the names or results of 10 people and Plan A, from this tool’s invented sample.',
  )

  const plans = [{ ...planA, threshold: 100 }, planB] as Scenario['plans']
  const performers = own.performers.map((one, i) => ({ ...one, name: `Colleague ${i + 1}` }))
  await placeScenario(page, baseURL as string, TEAM_KEY, { ...own, performers, plans })
  await page.reload()
  await expect(page.locator('.about')).toContainText('North desk')
  await expect(line).toHaveCount(0)

  // Now Plan A pays another amount than Plan B pays shares of, which is still the sample's.
  await page.emulateMedia({ media: 'screen' })
  await page.goto('./#plans')
  await typeInCell(page.locator('.plan').first(), plansCopy.payout, '300')
  await page.goto('./#summary')
  await expect(line).toHaveText(
    'Not the team’s own yet: the bonus opportunity of $500, from this tool’s invented sample.',
  )
  await expect(page.locator('.leftovers').getByRole('link')).toHaveText([
    'the bonus opportunity of $500',
  ])
  await page.locator('.leftovers').getByRole('link').click()
  await typeInCell(page, peopleCopy.field(performers[0], 1, peopleCopy.bonus), '400')
  await page.goto('./#summary')
  await expect(page.locator('.sheet')).toBeVisible()
  await expect(line).toHaveCount(0)
  await expect(page.locator('.leftovers')).toHaveCount(0)
})

test('it names the period in full, and the day', async ({ page }) => {
  await page.clock.setFixedTime(new Date(2026, 11, 26, 18))
  await page.goto('./#summary')
  await expect(page.locator('.about dd')).toHaveText([
    `${sampleScenario.name}${compareCopy.invented}`,
    'Third quarter of 2026',
    'December 26, 2026',
  ])
  await expect(page.locator('main.summary')).toContainText('If the third quarter of 2026 repeated')
  await expect(page.locator('main.summary')).not.toContainText('last quarter')
})

test('the button prints, with the day it is by then', async ({ page }) => {
  await page.addInitScript(() => {
    // As a browser does it: the page has no time to redraw between the event and the paper.
    window.print = () => {
      dispatchEvent(new Event('beforeprint'))
      document.title = `Printed ${document.querySelector('.about div:last-child dd')?.textContent}`
    }
  })
  await page.clock.setFixedTime(new Date(2026, 11, 26, 18))
  await page.goto('./#summary')
  await page.clock.setFixedTime(new Date(2027, 0, 4, 9))
  await page.getByRole('button', { name: summaryCopy.print, exact: true }).click()
  await expect(page).toHaveTitle('Printed January 4, 2027')
})

test('hidden names stay hidden on both screens, and are never lost', async ({ page, baseURL }) => {
  const own = { ...sampleScenario, name: 'North desk' }
  await placeScenario(page, baseURL as string, TEAM_KEY, own)
  await page.goto('./#summary')
  // Ids too: the sample's are first names.
  const words = own.performers.flatMap(({ name }) => name.split(' '))
  const anyName = new RegExp(`\\b(${words.join('|')})\\b`, 'i')
  const shown = async () => [
    await page.locator('body').innerHTML(),
    await page.locator('body').ariaSnapshot(),
  ]
  for (const text of await shown()) expect(text).toMatch(anyName) // proof that it would find one
  await page.locator('.toolbar').getByLabel(compareCopy.hideNames).check()
  for (const media of ['screen', 'print'] as const) {
    await page.emulateMedia({ media })
    await expect(page.locator('.outcome')).toContainText('Largest gain: Person 2, +$440.00')
    for (const text of await shown()) expect(text).not.toMatch(anyName)
  }
  await page.emulateMedia({ media: 'screen' })
  await toCompare(page)
  const onCompare = page.locator('.compare').getByLabel(compareCopy.hideNames)
  await expect(onCompare).toBeChecked()

  // Saving the weights saves the team with its names.
  await moveSlider(page, 'Tickets closed', 50)
  await page.getByRole('button', { name: weightsCopy.apply }).click()
  await expect(page.getByRole('region', { name: teamCopy.label })).toContainText(teamCopy.saved)
  const stored = await page.evaluate((key) => localStorage.getItem(key), TEAM_KEY)
  expect(JSON.parse(stored ?? '{}')).toMatchObject({
    performers: own.performers,
    measures: [{ weightTenths: 500 }, { weightTenths: 250 }, { weightTenths: 250 }],
  })
  await onCompare.uncheck()
  await toSummary(page)
  await expect(page.locator('.pay')).toContainText('Priya Nair')
})

for (const [state, changes, words] of [
  ['nobody can be compared', { results: [] }, compareCopy.nobody],
  ['there are no people', { performers: [], results: [] }, compareCopy.noPeople],
] as [string, Partial<Scenario>, string][]) {
  test(`when ${state}, it says so and still has the plans and the notice`, async ({
    page,
    baseURL,
  }) => {
    await placeScenario(page, baseURL as string, TEAM_KEY, { ...sampleScenario, ...changes })
    await page.goto('./#summary')
    await expect(page.locator('.sheet .left-out')).toContainText(words)
    await expect(page.locator('.sheet .rule')).toHaveCount(2)
    await expect(page.locator('.basis tbody tr')).toHaveCount(3)
    await expect(page.getByRole('note')).toHaveText(compareCopy.notice)
    for (const part of ['.outcome', '.sheet .costs', '.pay']) {
      await expect(page.locator(part)).toHaveCount(0)
    }
    expect(await accessibilityProblems(page)).toEqual([])
  })
}

test('at every width nothing is wrong, and nothing runs off the side', async ({
  page,
  baseURL,
}) => {
  await placeScenario(page, baseURL as string, TEAM_KEY, fullTeam(10))
  for (const address of ['./#summary', './#sample-summary']) {
    await page.goto(address)
    await fontsReady(page)
    for (const width of [320, 390, 768, 899, 900, 1099, 1100, 1366]) {
      await page.setViewportSize({ width, height: 800 })
      expect(await sideways(page), `${address}, ${width} wide`).toBe(0)
    }
    for (const width of [320, 1366]) {
      await page.setViewportSize({ width, height: 800 })
      expect(await accessibilityProblems(page), `${address}, ${width} wide`).toEqual([])
    }
  }
  await enlarge(page)
  for (const width of [320, 390, 768, 900, 1366]) {
    await page.setViewportSize({ width, height: 800 })
    expect(await sideways(page), `large text, ${width} wide`).toBe(0)
  }
})
