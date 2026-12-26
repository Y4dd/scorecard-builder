import { expect, test } from '@playwright/test'
import Papa from 'papaparse'
import { sampleScenario } from '../src/data/sampleScenario.ts'
import { compare } from '../src/logic/compare.ts'
import { badCsvs, buildScenario, goodCsv } from './fixtures.ts'
import { placeScenario } from './helpers.ts'

const weights = sampleScenario.measures.map((measure) => measure.weightTenths)

test('a built scenario works in the app’s own code', () => {
  const [a, b] = sampleScenario.plans
  const team = buildScenario(
    [
      ['Ada Moss', 100, 82, 4.7],
      ['Ben Hale', 110, 60, 4],
    ],
    { plans: [{ ...a, payoutCents: 20_000 } as typeof a, b] },
  )
  const { people, costs } = compare(team, weights)
  expect(people.map((person) => [person.performer.name, ...person.payouts])).toEqual([
    ['Ada Moss', 0, 44_000],
    ['Ben Hale', 20_000, 0],
  ])
  expect(costs).toEqual([20_000, 44_000])
})

test('a built team gets the comparison’s figures and marks', () => {
  const team = buildScenario([
    ['Ada Moss', 108, 79, 4.5],
    ['Ben Hale', 95, 70, 4.3],
  ])
  const { people, counts, atGoalCosts, maxCosts, largestLosses } = compare(team, weights)
  expect(counts).toEqual({ gain: 1, lose: 0, same: 1 })
  expect([atGoalCosts, maxCosts, largestLosses]).toEqual([
    [100_000, 100_000],
    [100_000, 120_000],
    [],
  ])
  expect(people.flatMap((p) => p.nearMisses.map((near) => [p.performer.name, near.plan]))).toEqual([
    ['Ada Moss', 0],
    ['Ben Hale', 1],
  ])
})

test('a person built with a missing result is left out of the comparison', () => {
  const { people, leftOut } = compare(buildScenario([['Ada Moss', 100, null, 4.7]]), weights)
  expect(people).toEqual([])
  expect(leftOut.map((l) => [l.performer.name, l.missing.map(({ id }) => id)])).toEqual([
    ['Ada Moss', ['solved']],
  ])
})

test('a result given as null is left out', () => {
  const { results } = buildScenario([['Ada Moss', 100, null, 4.7]])
  expect(results.map((result) => [result.measureId, result.value])).toEqual([
    ['tickets', 100],
    ['rating', 4.7],
  ])
})

test('a placed scenario is there when the page opens, and is not put back later', async ({
  page,
  baseURL,
}) => {
  const team = buildScenario([['Ada Moss', 100, 82, 4.7]])
  await placeScenario(page, baseURL as string, 'test-key', team)
  await page.goto('./')
  const stored = () => page.evaluate(() => localStorage.getItem('test-key'))
  expect(JSON.parse((await stored()) as string)).toEqual(team)

  await page.evaluate(() => localStorage.setItem('test-key', 'changed by the app'))
  await page.reload()
  expect(await stored()).toBe('changed by the app')
})

test('the good CSV is the sample team, with the optional actual payout', () => {
  const { data, meta, errors } = Papa.parse<Record<string, string>>(goodCsv, { header: true })
  const { measures, performers, results } = sampleScenario
  const paid = new Map(compare(sampleScenario, weights).people.map((p) => [p.performer, p.payouts]))
  expect(errors).toEqual([])
  expect(meta.fields).toEqual([
    'name',
    'role',
    'bonus_opportunity',
    'actual_payout',
    ...measures.map((measure) => measure.name),
  ])
  expect(data).toEqual(
    performers.map((performer) => ({
      name: performer.name,
      role: performer.role,
      bonus_opportunity: String(performer.bonusOpportunityCents / 100),
      actual_payout: String((paid.get(performer)?.[0] ?? Number.NaN) / 100),
      ...Object.fromEntries(
        measures.map(({ id, name }) => [
          name,
          String(results.find((r) => r.performerId === performer.id && r.measureId === id)?.value),
        ]),
      ),
    })),
  )
})

/** Every value with its place, such as "3 Solved first time: 82". */
function cells(csv: string) {
  const [header, ...rows] = Papa.parse<string[]>(csv).data
  return rows.flatMap((row, i) => row.map((value, c) => `${i + 2} ${header[c]}: ${value}`))
}

for (const { rule, row, column, csv } of badCsvs) {
  test(`the CSV where ${rule} differs from the good one only there`, () => {
    const [good, bad] = [cells(goodCsv), cells(csv)]
    const changed = [
      ...bad.filter((cell) => !good.includes(cell)),
      ...good.filter((cell) => !bad.includes(cell)),
    ].map((cell) => cell.split(':')[0])
    const people = sampleScenario.performers.map((_, i) => i + 2)
    const expected = row === 1 ? people : [row] // a fault in the header touches the whole column
    expect([...new Set(changed)]).toEqual(expected.map((line) => `${line} ${column}`))
  })
}
