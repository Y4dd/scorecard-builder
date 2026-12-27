// The Compare screen with a team that isn't the sample: other measures, plans, names, amounts and sizes,
// people who can't be compared, and keeping the weights.
import { expect, type Page, test } from '@playwright/test'
import { navCopy } from '../src/copy/app.ts'
import { compareCopy } from '../src/copy/compare.ts'
import { teamCopy } from '../src/copy/team.ts'
import { weightsCopy } from '../src/copy/weights.ts'
import { sampleScenario } from '../src/data/sampleScenario.ts'
import { TEAM_KEY } from '../src/store/saved.ts'
import type { Plan, Scenario } from '../src/types.ts'
import { openEveryone, redoByHand } from './byHand.ts'
import { buildScenario, fiveMeasures, largeTeam, newScorecard } from './fixtures.ts'
import {
  accessibilityProblems,
  enlarge,
  fontsReady,
  moveSlider,
  placeScenario,
  readCosts,
  readPayouts,
} from './helpers.ts'

async function open(page: Page, baseURL: string | undefined, scenario: Scenario) {
  await placeScenario(page, baseURL as string, TEAM_KEY, scenario)
  await page.goto('./')
  await fontsReady(page)
}
const stored = (page: Page) => page.evaluate((key) => localStorage.getItem(key), TEAM_KEY)
const names = ({ performers }: Scenario) => performers.map(({ name }) => name)
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true })
const applyButton = (page: Page) => page.getByRole('button', { name: weightsCopy.apply })
const applied = (page: Page) => page.locator('#applied')
const sideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)

// Lower is better for the minutes, and the change in rating can be below zero.
const [, minutes, change] = fiveMeasures
const desk = (plans: [Plan, Plan]): Scenario => {
  const built = buildScenario(
    [
      ['Ada Moss', 72, 18, 12.5],
      ['Ben Hale', 96, 41, -4],
      ['Cy Ortiz', 131, 66, 31],
      ['Dee Wong', 88, 30, -12],
      ['Ed Frost', 60, 9, 60],
    ],
    {
      name: 'Night desk',
      period: 'spring',
      measures: [
        { ...sampleScenario.measures[0], name: 'Calls answered', weightTenths: 415 },
        { ...minutes, weightTenths: 335 },
        { ...change, weightTenths: 250 },
      ],
      plans,
      comparePlanIds: [plans[0].id, plans[1].id],
    },
  )
  const bonuses = [50_000, 125_000, 50_000, 99_999, 240_050]
  return {
    ...built,
    performers: built.performers.map((one, i) => ({ ...one, bonusOpportunityCents: bonuses[i] })),
  }
}
const OLD: Record<Plan['type'], Plan> = {
  threshold: {
    id: 'old',
    name: 'Old bonus',
    type: 'threshold',
    measureId: 'wait',
    threshold: 30,
    payoutCents: 60_000,
  },
  scorecard: { ...newScorecard, id: 'old', name: 'Old scorecard', minScore: 45, capPercent: 90 },
  actual: {
    id: 'old',
    name: 'Paid before',
    type: 'actual',
    payoutsCents: Object.fromEntries(
      [61_050, 0, 99_999, 120_000, 5].map((cents, i) => [`person-${i + 1}`, cents]),
    ),
  },
}
const NEW: Record<Plan['type'], Plan> = {
  threshold: {
    id: 'new',
    name: 'New bonus',
    type: 'threshold',
    measureId: sampleScenario.measures[0].id,
    threshold: 88,
    payoutCents: 75_025,
  },
  scorecard: { ...newScorecard, id: 'new' },
  actual: {
    id: 'new',
    name: 'Paid after',
    type: 'actual',
    payoutsCents: Object.fromEntries(
      [80_000, 20_000, 0, 120_000, 9_995].map((cents, i) => [`person-${i + 1}`, cents]),
    ),
  },
}
const KIND = {
  threshold: ['a bonus on Minutes until the first answer alone', 'a bonus on Calls answered alone'],
  scorecard: ['a scorecard of 3 measures', 'a scorecard of 3 measures'],
  actual: ['what was paid', 'what was paid'],
}
const types = ['threshold', 'scorecard', 'actual'] as const
for (const before of types) {
  for (const after of types) {
    test(`${before} against ${after}: the words fit, and every payout follows by hand`, async ({
      page,
      baseURL,
    }) => {
      const plans: [Plan, Plan] = [OLD[before], NEW[after]]
      const scenario = desk(plans)
      await open(page, baseURL, scenario)
      const [first, second] = [KIND[before][0], KIND[after][1]]
      await expect(page.locator('.lead')).toHaveText(
        first === second
          ? `If spring repeated, with ${plans[1].name} in place of ${plans[0].name} (each ${first}):`
          : `If spring repeated, with ${second} (${plans[1].name}) in place of ${first} (${plans[0].name}):`,
      )
      // The sample's words are nowhere.
      await expect(page.locator('main.compare')).not.toContainText(
        /last quarter|invented|undefined|NaN/,
      )
      await openEveryone(page, 5)
      await redoByHand(page, names(scenario))
      await moveSlider(page, 'Minutes until the first answer', 71)
      await moveSlider(page, 'Net promoter score', 3)
      await expect(page.locator('.held')).toHaveCount(0)
      await redoByHand(page, names(scenario))

      // What a plan costs is what its column adds up to, and only a rule can say what it would cost.
      const [, , ...totals] = (await readPayouts(page)).at(-1) ?? []
      const costs = await readCosts(page)
      expect(costs.map((row) => row[1])).toEqual(totals.slice(0, 2))
      expect(costs.map((row) => row[3] === compareCopy.noRule)).toEqual(
        plans.map(({ type }) => type === 'actual'),
      )
    })
  }
}

test('who is left out is named with what is missing, and counts nowhere else', async ({
  page,
  baseURL,
}) => {
  const full = desk([OLD.actual, NEW.scorecard])
  const scenario: Scenario = {
    ...full,
    // Ada and Dee have no change in score, and nobody entered what Ben was paid.
    results: full.results.filter(
      ({ performerId, measureId }) =>
        measureId !== change.id || !['person-1', 'person-4'].includes(performerId),
    ),
    plans: [
      { ...OLD.actual, payoutsCents: { ...payouts(OLD.actual), 'person-2': null } } as Plan,
      NEW.scorecard,
    ],
  }
  await open(page, baseURL, scenario)
  const block = page.locator('.compare .left-out')
  await expect(block).toHaveText(
    '3 people are left out of both plans and their costs. No result for Net promoter score: Ada Moss and Dee Wong. No amount entered for Paid before: Ben Hale. Fill it in under People',
  )
  await openEveryone(page, 2)
  await redoByHand(page, ['Cy Ortiz', 'Ed Frost'])
  await expect(page.locator('.person')).toHaveCount(2)
  expect(await accessibilityProblems(page)).toEqual([])

  // Their names can be hidden too, and paper has the names but not the link.
  await page.getByLabel(compareCopy.hideNames).check()
  await expect(block).toContainText('Person 1 and Person 4')
  await expect(page.locator('main.compare')).not.toContainText(/Ada|Ben|Dee/)
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.summary .left-out')).toContainText('Person 1 and Person 4')
  await expect(page.locator('.summary .left-out')).toBeVisible()
  await expect(link(page, compareCopy.fillIn)).toBeHidden()
  await page.emulateMedia({ media: 'screen' })
  await link(page, compareCopy.fillIn).click()
  await expect(link(page, navCopy.screens.people)).toHaveAttribute('aria-current', 'page')
})
const payouts = (plan: Plan) => (plan.type === 'actual' ? plan.payoutsCents : {})

for (const [state, change, words] of [
  [
    'nobody can be compared',
    { results: [] },
    `${compareCopy.nobody} No result for Calls answered, Minutes until the first answer, and Net promoter score: Ada Moss, Ben Hale, Cy Ortiz, Dee Wong, and Ed Frost. ${compareCopy.fillIn}`,
  ],
  [
    'there are no people',
    { performers: [], results: [] },
    `${compareCopy.noPeople} ${compareCopy.addPeople}`,
  ],
] as [string, Partial<Scenario>, string][]) {
  test(`when ${state}, the page says what is missing instead of an empty chart`, async ({
    page,
    baseURL,
  }) => {
    await open(page, baseURL, {
      ...desk([OLD.threshold, NEW.scorecard]),
      ...change,
    })
    await expect(page.locator('.compare .left-out')).toHaveText(words)
    await expect(page.locator('.compare .notice')).toHaveText(compareCopy.notice)
    for (const part of ['.chart', '.payouts', '.costs', '.result', '.weights']) {
      await expect(page.locator(part)).toHaveCount(0)
    }
    for (const width of [1366, 360]) {
      await page.setViewportSize({ width, height: 700 })
      expect(await sideways(page)).toBe(0)
      expect(await accessibilityProblems(page)).toEqual([])
    }
    // Names hidden before can be shown again here too.
    const hide = page.getByLabel(compareCopy.hideNames)
    if (state === 'nobody can be compared') {
      // On its own line under who is left out, not beside a chart that isn't there.
      await page.setViewportSize({ width: 1366, height: 700 })
      const [block, label, notice] = await Promise.all(
        ['.nobody', '.hide-names', '.notice'].map((part) =>
          page.locator(`.compare > ${part}`).evaluate((el) => {
            const { x, y, height } = el.getBoundingClientRect()
            return { x, y, bottom: y + height }
          }),
        ),
      )
      expect(label.x).toBe(block.x)
      expect(label.y).toBeGreaterThanOrEqual(block.bottom)
      expect(notice.y).toBeGreaterThanOrEqual(label.bottom)
      await hide.check()
      await expect(page.locator('.compare .left-out')).toContainText('Person 1, Person 2')
      await hide.uncheck()
      await expect(page.locator('.compare .left-out')).toHaveText(words)
    } else await expect(hide).toHaveCount(0)
    await page.locator('.compare .left-out a').click()
    await expect(link(page, navCopy.screens.people)).toHaveAttribute('aria-current', 'page')
  })
}

test('one measure has all the weight, and nothing to move or apply', async ({ page, baseURL }) => {
  const scenario = buildScenario(
    [
      ['Ann Lee', 25],
      ['Bo Li', 45],
    ],
    {
      measures: [{ ...minutes, weightTenths: 1000 }],
      plans: [OLD.threshold, NEW.scorecard],
      comparePlanIds: ['old', 'new'],
      period: '',
    },
  )
  await open(page, baseURL, scenario)
  await expect(page.locator('.lead')).toContainText(
    'If this period repeated, with a scorecard of 1',
  )
  await expect(page.locator('.weights')).toContainText(weightsCopy.only)
  await expect(page.locator('.weight')).toHaveText('Minutes until the first answer100%')
  await expect(page.getByRole('slider')).toHaveCount(0)
  await expect(page.locator('.weights').getByRole('button')).toHaveCount(1) // what a weight is
  await openEveryone(page, 2)
  await redoByHand(page, ['Ann Lee', 'Bo Li'])
  expect(await accessibilityProblems(page)).toEqual([])
})

const LONG = 'Maximiliana Alexandrovna Featherstonehaugh-Cholmondeley the Younger'
/**
 * Thirty people, some with names too long for any column, and one paid up to $960,000. The first measure
 * counts for more than the others, so what the scorecard can cost at most goes past a million as its
 * weight grows, and gets longer.
 */
const hardest = (): Scenario => {
  const team = largeTeam(30)
  return {
    ...team,
    name: 'Renewals and long-term partnerships, north and north-east region',
    measures: team.measures.map((one, i) => ({ ...one, cap: i === 0 ? 150 : 100 })),
    performers: team.performers.map((one, i) => ({
      ...one,
      name: i % 4 === 0 ? `${LONG} ${i}` : one.name,
      bonusOpportunityCents: one.bonusOpportunityCents * (i === 8 ? 400 : 1),
    })),
  }
}

for (const [size, scenario] of [
  ['two people', { ...largeTeam(2) }],
  ['ten people', largeTeam(10)],
  ['thirty people with long names and large amounts', hardest()],
] as const) {
  for (const [width, height] of [
    [1366, 650],
    [1366, 520],
    [900, 700],
    [390, 664],
  ]) {
    // Two people's table is so short that the lowest window can only show the page's end. The panel ends
    // with the table there, and goes along when somebody in it gets a line more.
    if (height === 520 && scenario.performers.length === 2) continue
    test(`${size}, ${width} by ${height}: the sliders stay where they are while one moves`, async ({
      page,
      baseURL,
    }) => {
      await page.setViewportSize({ width, height })
      await open(page, baseURL, scenario)
      const sliders = page.getByRole('slider')
      await expect(sliders).toHaveCount(5)
      await expect(page.locator('.person')).toHaveCount(scenario.performers.length)
      // In the lowest window, the page has moved on and the panel has stopped with its last line in view.
      const low = height === 520
      const slider = low ? sliders.last() : sliders.first()
      const shown = page.locator('.weight span').nth(low ? 4 : 0)
      if (low) await page.locator('.payouts').evaluate((table) => table.scrollIntoView())
      else await slider.scrollIntoViewIfNeeded()
      const tops = () =>
        page
          .locator('.weights, .weight input')
          .evaluateAll((all) => all.map((el) => Math.round(el.getBoundingClientRect().top)))
      const before = await tops()
      const box = await slider.boundingBox()
      if (!box) throw new Error('The slider is not on the page')
      const y = box.y + box.height / 2
      await page.mouse.move(box.x + box.width * 0.3, y)
      await page.mouse.down()
      for (const share of [0.02, 0.17, 0.33, 0.5, 0.71, 0.98]) {
        const last = await shown.textContent()
        await page.mouse.move(box.x + box.width * share, y, { steps: 3 })
        await expect(shown).not.toHaveText(last ?? '')
        expect(await tops(), `at ${share}`).toEqual(before)
      }
      await page.mouse.up()
      await expect(page.locator('.held')).toHaveCount(0)
      // There it may stop higher once the slider is let go, if a line under the sliders got longer.
      if (low) await expect(page.locator('.apply')).toBeInViewport({ ratio: 1 })
      else expect(await tops(), 'let go').toEqual(before)
      expect(await sideways(page)).toBe(0)
    })
  }
}

test('an own team has its name once, and its sliders right under the result, however tall the rest is', async ({
  page,
  baseURL,
}) => {
  const team = largeTeam(10)
  // Somebody left out makes the costs beside the result two lines taller.
  await open(page, baseURL, { ...team, results: team.results.slice(1) })
  await expect(page.locator('.compare .left-out')).toBeVisible()
  // For a screen reader it is still the heading above the result.
  await expect(page.getByRole('heading', { name: team.name, level: 2 })).toHaveCount(1)
  for (const width of [1366, 900, 390]) {
    await page.setViewportSize({ width, height: 700 })
    expect((await page.locator('.result h2').boundingBox())?.width, `${width} wide`).toBe(1)
    if (width === 390) continue
    const [result, sliders] = await Promise.all(
      ['.why', '.weights'].map((part) => page.locator(part).boundingBox()),
    )
    if (!result || !sliders) throw new Error('No result or no sliders')
    const room = sliders.y - result.y - result.height
    expect(room, `${width} wide`).toBeGreaterThan(0)
    expect(room, `${width} wide`).toBeLessThan(20)
  }
})

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true })

  test('“Hide names” is on the line of the chart’s heading, and its room for a finger moves nothing', async ({
    page,
  }) => {
    await page.goto('./')
    await fontsReady(page)
    for (const width of [390, 760, 1000]) {
      await page.setViewportSize({ width, height: 700 })
      const places = () =>
        page.locator('figure').evaluate((figure) => {
          const heading = document.createRange()
          heading.selectNodeContents(figure.querySelector('h3') as Element)
          const [line] = heading.getClientRects() // on a phone it has two
          const label = (document.querySelector('.hide-names') as Element).getBoundingClientRect()
          const key = (figure.querySelector('.rule') as Element).getBoundingClientRect()
          const off = (label.top + label.bottom - line.top - line.bottom) / 2
          const gap = key.top - heading.getBoundingClientRect().bottom
          return { finger: label.height, onLine: Math.abs(off) < 3, closeUnder: gap < 10 }
        })
      await expect
        .poll(places, `${width} wide`)
        .toEqual({ finger: 44, onLine: true, closeUnder: true })
    }
  })
})

test('on a phone, names that start alike can be told apart in the chart', async ({
  page,
  baseURL,
}) => {
  const team = largeTeam(3)
  const alike = ['Christopher Johnson', 'Christopher Johnson-Brown', 'Christopher Johnson-Reed']
  await page.setViewportSize({ width: 390, height: 664 })
  await open(page, baseURL, {
    ...team,
    performers: team.performers.map((one, i) => ({ ...one, name: alike[i] })),
  })
  const cut = await page.locator('.chart .name').evaluateAll((names) =>
    names.map((name) => {
      const text = document.createRange()
      text.selectNodeContents(name)
      const [all, shown] = [text.getBoundingClientRect(), name.getBoundingClientRect()]
      return Math.max(all.right - shown.right, all.bottom - shown.bottom)
    }),
  )
  expect(cut).toHaveLength(3)
  expect(Math.max(...cut), 'part of a name that isn’t shown').toBeLessThan(5)
})

/** Every text has its own line and its own column. Lists each two where one covers the other. */
const covered = (page: Page, places = '.result, .money, .chart, .weights') =>
  page.locator(places).evaluateAll((places) =>
    places.flatMap((place) => {
      const walk = document.createTreeWalker(place, NodeFilter.SHOW_TEXT)
      const boxes: { node: Node; text: string; box: DOMRect }[] = []
      while (walk.nextNode()) {
        const node = walk.currentNode
        const parent = node.parentElement as Element
        if (!node.textContent?.trim() || parent.closest('.unseen')) continue
        const range = document.createRange()
        range.selectNodeContents(node)
        const clip = parent.closest('.name > span, .one-line > span')?.getBoundingClientRect()
        for (const rect of range.getClientRects()) {
          const right = Math.min(rect.right, clip?.right ?? rect.right)
          const bottom = Math.min(rect.bottom, clip?.bottom ?? rect.bottom)
          if (bottom <= rect.top) continue // a line of a name that isn't shown
          boxes.push({
            node,
            text: node.textContent,
            box: new DOMRect(rect.left, rect.top, right - rect.left, bottom - rect.top),
          })
        }
      }
      return boxes.flatMap((a, i) =>
        boxes.slice(i + 1).flatMap((b) => {
          const across = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left)
          const down = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top)
          return a.node !== b.node && across > 1 && down > 5 ? [`${a.text} | ${b.text}`] : []
        }),
      )
    }),
  )

test('long names and large amounts run into nothing, and the scale has round steps', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL, hardest())
  for (const width of [1366, 900, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 800 })
    expect(await covered(page), `${width} wide`).toEqual([])
    expect(await sideways(page), `${width} wide`).toBe(0)
    await expect(page.locator('.tick')).toHaveText(['$0', '$500K', '$1M'])
    // A name in the chart ends before the bars begin.
    const past = await page.locator('.chart').evaluate((chart) => {
      const bars = chart.querySelector('.grid')?.getBoundingClientRect().left ?? 0
      const ends = [...chart.querySelectorAll('.name')].map(
        (el) => el.getBoundingClientRect().right,
      )
      return Math.max(...ends) - bars
    })
    expect(past, `${width} wide`).toBeLessThan(0)
  }
  expect(await accessibilityProblems(page)).toEqual([])
})

test('the chart’s words are beside its bars, and grow with the reader’s text size as far as they fit', async ({
  page,
  baseURL,
}) => {
  /** The size of the words, how far the longest name is from the bars, and a bar from its difference. */
  const chart = () =>
    page.locator('.chart').evaluate((chart) => {
      const text = document.createRange()
      const ends = [...chart.querySelectorAll('.name')].map((name) => {
        text.selectNodeContents(name)
        const cut = name.getBoundingClientRect().right
        return Math.min(cut, text.getBoundingClientRect().right)
      })
      const rooms = [...chart.querySelectorAll('.person')].flatMap((person) => {
        const difference = person.querySelector('.difference')?.getBoundingClientRect().left ?? 0
        const drawn = person.querySelectorAll('rect, .zero')
        return [...drawn].map((one) => difference - one.getBoundingClientRect().right)
      })
      return {
        size: Number.parseFloat(getComputedStyle(chart).fontSize),
        toNames:
          (chart.querySelector('.grid')?.getBoundingClientRect().left ?? 0) - Math.min(...ends),
        toDifferences: Math.min(...rooms),
      }
    })
  await open(page, baseURL, hardest())
  for (const [width, larger] of [
    [1366, 26],
    [900, 24],
    [390, 16],
    [320, 13],
  ]) {
    await page.setViewportSize({ width, height: 800 })
    for (const size of [13, larger]) {
      await page.evaluate(() => document.documentElement.removeAttribute('style'))
      if (size === larger) await enlarge(page)
      const { size: seen, toNames, toDifferences } = await chart()
      const where = `${width} wide, ${size === larger ? 'large' : 'usual'} text`
      expect(Math.floor(seen), where).toBe(size)
      expect(toNames, where).toBeGreaterThan(0)
      expect(toNames, where).toBeLessThan(10)
      expect(toDifferences, where).toBeGreaterThan(0)
      expect(await covered(page, '.chart'), where).toEqual([])
    }
  }
})

test('every bar is as long as its payout on the chart’s scale', async ({ page, baseURL }) => {
  await open(page, baseURL, largeTeam(10))
  await expect(page.locator('.tick')).toHaveText(['$0', '$1,000', '$2,000', '$3,000'])
  const drawn = await page.locator('.chart').evaluate((chart) => {
    const lines = [...chart.querySelectorAll('.grid')].map((line) => line.getBoundingClientRect().x)
    const dollar = (lines[3] - lines[0]) / 3000
    return [...chart.querySelectorAll('.person')].map((person) =>
      [...person.querySelectorAll('rect:not(.square)')].map(
        (bar) => bar.getBoundingClientRect().width / dollar,
      ),
    )
  })
  const rows = (await readPayouts(page)).slice(0, -1)
  for (const [i, bars] of drawn.entries()) {
    for (const plan of [0, 1]) {
      const paid = Number(rows[i][2 + plan]?.replace(/[$,]/g, ''))
      expect(Math.abs(bars[plan] - paid), `${rows[i][0]}, plan ${plan}`).toBeLessThan(15)
    }
  }
})

test('all five sliders and the way to apply them are in view beside the table', async ({
  page,
  baseURL,
}) => {
  await page.setViewportSize({ width: 1366, height: 650 })
  await open(page, baseURL, largeTeam(30))
  await page.locator('.payouts tbody').nth(12).scrollIntoViewIfNeeded()
  for (const slider of await page.getByRole('slider').all()) {
    await expect(slider).toBeInViewport({ ratio: 1 })
  }
  await expect(page.locator('.apply')).toBeInViewport({ ratio: 1 })
})

test('Apply keeps the sliders’ weights as the team’s own, and nothing else changes', async ({
  page,
  baseURL,
}) => {
  const scenario = desk([OLD.threshold, NEW.scorecard])
  await open(page, baseURL, scenario)
  const before = await stored(page)
  await expect(applied(page)).toHaveText(weightsCopy.applied)
  // With the weights as they are, the button does nothing.
  await applyButton(page).click()
  expect(await stored(page)).toBe(before)

  await page.getByLabel(compareCopy.hideNames).check()
  await moveSlider(page, 'Calls answered', 60)
  await expect(applied(page)).toHaveText(weightsCopy.notApplied)
  expect(await accessibilityProblems(page)).toEqual([])
  const shown = await page.locator('.weight span').allTextContents()
  const payouts = await readPayouts(page)
  expect(await stored(page)).toBe(before)
  await applyButton(page).focus()
  await page.keyboard.press('Enter')
  await expect(applied(page)).toHaveText(weightsCopy.applied)
  // The keyboard stays where it was, and the page shows the same figures.
  await expect(applyButton(page)).toBeFocused()
  expect(await readPayouts(page)).toEqual(payouts)
  await expect(page.locator('.biggest')).toContainText(weightsCopy.place)

  // Hidden names aren't saved in place of the real ones.
  const saved: Scenario = JSON.parse((await stored(page)) ?? '')
  const weights = saved.measures.map(({ weightTenths }) => weightTenths)
  expect(weights.map((tenths) => `${tenths / 10}%`)).toEqual(shown)
  expect(saved).toEqual({
    ...scenario,
    updatedAt: saved.updatedAt,
    measures: scenario.measures.map((one, i) => ({ ...one, weightTenths: weights[i] })),
  })
  await page.reload()
  await expect(page.locator('.weight span')).toHaveText(shown)
  // Reset goes back to the team's own weights, which are now these.
  await moveSlider(page, 'Calls answered', 10)
  await page.getByRole('button', { name: weightsCopy.reset }).click()
  await expect(page.locator('.weight span')).toHaveText(shown)
})

// Acceptance test 12.
test('a slider moved and not applied leaves what is stored as it was', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL, desk([OLD.threshold, NEW.scorecard]))
  const before = await stored(page)
  const start = await page.locator('.weight span').allTextContents()
  const move = async () => {
    await moveSlider(page, 'Calls answered', 85)
    await expect(applied(page)).toHaveText(weightsCopy.notApplied)
  }
  // The line at the top says so too, above the sliders and without moving them, on the narrowest phone too.
  const line = page.getByRole('region', { name: teamCopy.label }).getByRole('status')
  for (const width of [320, 390, 1366]) {
    await page.setViewportSize({ width, height: 700 })
    const place = async () => Math.round((await page.locator('.result').boundingBox())?.y ?? 0)
    await expect(line).toHaveText(teamCopy.saved)
    await page.evaluate(() => scrollTo(0, 0))
    const top = await place()
    await move()
    await expect(line).toHaveText(teamCopy.weightsMoved)
    await page.evaluate(() => scrollTo(0, 0))
    expect(await place(), `${width} wide`).toBe(top)
    if (width < 1366) await page.getByRole('button', { name: weightsCopy.reset }).click()
  }
  const moved = await page.locator('.weight span').allTextContents()
  // Another screen and back: the slider is where it was left, and still not applied.
  // Where a team is typed in, the line is about what was typed.
  await link(page, navCopy.screens.measures).click()
  await expect(applied(page)).toBeHidden()
  await expect(line).toHaveText(teamCopy.saved)
  expect(await stored(page)).toBe(before)
  await link(page, navCopy.screens.summary).click()
  await expect(line).toHaveText(teamCopy.weightsMoved)
  await link(page, navCopy.screens.compare).click()
  await expect(page.locator('.weight span')).toHaveText(moved)
  await expect(applied(page)).toHaveText(weightsCopy.notApplied)
  // The sample and back, then away from the page and back: the team's own weights again.
  await link(page, teamCopy.lookAtSample).click()
  await expect(applied(page)).toHaveCount(0)
  await link(page, teamCopy.back).click()
  await expect(page.locator('.weight span')).toHaveText(start)
  await expect(applied(page)).toHaveText(weightsCopy.applied)
  await expect(line).toHaveText(teamCopy.saved)
  expect(await stored(page)).toBe(before)
  await move()
  await page.goto('about:blank')
  await page.goto('./')
  await expect(page.locator('.weight span')).toHaveText(start)
  expect(await stored(page)).toBe(before)
})

test('weights wait to be applied while the team has a change that can’t be saved', async ({
  page,
  baseURL,
}) => {
  await open(page, baseURL, desk([OLD.threshold, NEW.scorecard]))
  const before = await stored(page)
  await moveSlider(page, 'Calls answered', 60)
  const name = page.getByLabel(teamCopy.name)
  await name.fill('')
  await expect(applied(page)).toHaveText(weightsCopy.cantApply)
  await expect(applyButton(page)).toHaveCount(0)
  expect(await stored(page)).toBe(before)
  await name.fill('Day desk')
  await expect(applied(page)).toHaveText(weightsCopy.notApplied)
  await applyButton(page).click()
  await expect(applied(page)).toHaveText(weightsCopy.applied)
  const saved: Scenario = JSON.parse((await stored(page)) ?? '')
  expect([saved.name, saved.measures[0].weightTenths]).toEqual(['Day desk', 600])
})

test('the sample’s weights can’t be applied', async ({ page }) => {
  await page.goto('./')
  await moveSlider(page, 'Tickets closed', 60)
  await expect(page.locator('.held')).toHaveCount(0)
  await expect(page.locator('.apply')).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.length)).toBe(0)
})
