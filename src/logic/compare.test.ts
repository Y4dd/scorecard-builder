import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sampleScenario } from '../data/sampleScenario.ts'
import type { Plan, Scenario } from '../types.ts'
import { compare } from './compare.ts'

const start = sampleScenario.measures.map((measure) => measure.weightTenths)

/** Name, total score, Plan A, Plan B and difference, in the order shown. */
const rows = (scenario: Scenario, weights: number[]) =>
  compare(scenario, weights).people.map((person) => [
    person.performer.name,
    person.total / 10_000,
    ...person.payouts.map((cents) => cents / 100),
    person.difference / 100,
  ])

test('the sample matches the kickoff table, sorted by difference, ties in the order entered', () => {
  assert.deepEqual(rows(sampleScenario, start), [
    ['Priya Nair', 88, 0, 440, 440],
    ['Luis Ortega', 81.5, 0, 407.5, 407.5],
    ['Eva Lind', 77, 0, 385, 385],
    ['Sam Okafor', 45, 0, 0, 0],
    ['Alex Kim', 11.5, 0, 0, 0],
    ['Noor Hassan', 93.5, 500, 467.5, -32.5],
    ['Mei Tan', 77.5, 500, 387.5, -112.5],
    ['Dana Reyes', 57, 500, 285, -215],
    ['Tom Walsh', 56, 500, 280, -220],
    ['Jordan Blake', 42, 500, 0, -500],
  ])
  assert.deepEqual(compare(sampleScenario, start).costs, [250_000, 265_250])
})

test('the chart scale covers the most either plan can pay one person', () => {
  assert.equal(compare(sampleScenario, start).mostCents, 60_000)
})

test('weights that favour one measure change the scorecard plan only', () => {
  const byName = new Map(rows(sampleScenario, [1000, 0, 0]).map((row) => [row[0], row]))
  assert.deepEqual(byName.get('Tom Walsh'), ['Tom Walsh', 120, 500, 600, 100]) // 125, capped at 120
  assert.deepEqual(byName.get('Sam Okafor'), ['Sam Okafor', 37.5, 0, 0, 0]) // under the minimum
  assert.deepEqual(byName.get('Priya Nair'), ['Priya Nair', 50, 0, 250, 250]) // exactly on it
})

test('the plan cap limits a payout, and no minimum pays a low score', () => {
  const [a, b] = sampleScenario.plans
  const plans = [a, { ...b, minScore: null, capPercent: 80 } as typeof b]
  const byName = new Map(rows({ ...sampleScenario, plans }, start).map((row) => [row[0], row]))
  assert.deepEqual(byName.get('Priya Nair'), ['Priya Nair', 88, 0, 400, 400])
  assert.deepEqual(byName.get('Alex Kim'), ['Alex Kim', 11.5, 0, 57.5, 57.5])
})

/** Who a threshold plan at this many tickets pays, in the order entered. */
const paidAt = (threshold: number, tickets = sampleScenario.measures[0]) => {
  const [a, b] = sampleScenario.plans
  const plans = [{ ...a, threshold } as typeof a, b]
  const measures = [tickets, ...sampleScenario.measures.slice(1)]
  const { people } = compare({ ...sampleScenario, plans, measures }, start)
  const paid = new Set(people.filter((p) => p.payouts[0] > 0).map((p) => p.performer.name))
  return sampleScenario.performers.map((p) => p.name).filter((name) => paid.has(name))
}

test('a threshold pays someone exactly on it, whichever direction is better', () => {
  const higher = ['Tom Walsh', 'Mei Tan', 'Jordan Blake', 'Dana Reyes', 'Noor Hassan'] // Noor: 112
  assert.deepEqual(paidAt(112), higher)
  const lower = ['Priya Nair', 'Sam Okafor', 'Luis Ortega', 'Eva Lind', 'Alex Kim'] // Luis: 108
  assert.deepEqual(paidAt(108, { ...sampleScenario.measures[0], baseline: 120, goal: 80 }), lower)
})

test('someone with a missing result is left out of both plans and their costs', () => {
  const results = sampleScenario.results.filter(
    (r) => r.performerId !== 'tom' || r.measureId !== 'rating', // Plan A doesn't use the rating
  )
  const { people, leftOut, costs } = compare({ ...sampleScenario, results }, start)
  assert.equal(people.length, 9)
  assert.deepEqual(
    leftOut.map((l) => [l.performer.name, l.reason]),
    [['Tom Walsh', 'incomplete']],
  )
  assert.deepEqual(costs, [200_000, 237_250])
})

test('a blank actual payout leaves the person out only when that plan is compared', () => {
  const [a, b] = sampleScenario.plans
  const paid: Plan = {
    id: 'last',
    name: 'Last quarter',
    type: 'actual',
    payoutsCents: Object.fromEntries(
      sampleScenario.performers.map((p) => [p.id, p.id === 'tom' ? null : 70_000]),
    ),
  }
  const plans = [a, b, paid]
  const against = compare({ ...sampleScenario, plans, comparePlanIds: ['last', b.id] }, start)
  assert.deepEqual(
    against.leftOut.map((l) => [l.performer.name, l.reason]),
    [['Tom Walsh', 'noActualPayout']],
  )
  assert.deepEqual(against.costs, [630_000, 237_250])
  assert.equal(against.mostCents, 70_000) // above the scorecard's $600
  assert.equal(compare({ ...sampleScenario, plans }, start).people.length, 10)
})

test('with nobody to compare, the figures are zero', () => {
  const paid: Plan = { id: 'last', name: 'Last quarter', type: 'actual', payoutsCents: {} }
  const scenario: Scenario = { ...sampleScenario, plans: [paid], comparePlanIds: ['last', 'last'] }
  const { people, costs, mostCents } = compare(scenario, start)
  assert.deepEqual([people, costs, mostCents], [[], [0, 0], 0])
})
