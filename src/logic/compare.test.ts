import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sampleScenario } from '../data/sampleScenario.ts'
import type { Scenario } from '../types.ts'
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
