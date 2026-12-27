import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sampleScenario } from '../data/sampleScenario.ts'
import { compare } from '../logic/compare.ts'
import type { Plan, Scenario } from '../types.ts'
import { periodInFull } from './compare.ts'
import { shortLossReason, summaryCopy } from './summary.ts'

const START = [400, 300, 300]
const [planA, planB] = sampleScenario.plans

/** The short reason of everyone who has one, by first name. */
function reasons(changes: Partial<Scenario> = {}, weights = START) {
  const { people, plans } = compare({ ...sampleScenario, ...changes }, weights)
  return Object.fromEntries(
    people.flatMap((person) => {
      const reason = shortLossReason(person, plans, weights)
      return reason ? [[person.performer.id, reason]] : []
    }),
  )
}

test('the five who lose under the sample’s plans', () => {
  assert.deepEqual(reasons(), {
    noor: '$500.00 × 93.5% = $467.50. Largest weighted shortfall: Tickets closed (112, goal 120).',
    mei: '$500.00 × 77.5% = $387.50. Largest weighted shortfall: Customer rating (4.4, goal 4.6).',
    dana: '$500.00 × 57% = $285.00. Largest weighted shortfall: Solved first time (66, goal 80).',
    tom: '$500.00 × 56% = $280.00. Largest weighted shortfall: Solved first time (62, goal 80).',
    // A score of 0 on both, at the same weight.
    jordan:
      'Below the minimum of 50, so $0.00. Largest weighted shortfalls: Solved first time (58) and Customer rating (3.9).',
  })
})

test('a total held at the plan’s cap has no shortfall to name', () => {
  const plans = [planA, { ...planB, capPercent: 60 } as Plan]
  assert.equal(reasons({ plans }).noor, '93.5 is above the cap of 60, so $500.00 × 60% = $300.00.')
})

test('a shortfall counts by the weight in use, and a measure of no weight has none', () => {
  assert.match(reasons({}, [0, 1000, 0]).tom, /shortfall: Solved first time/)
  assert.match(reasons({}, [100, 0, 900]).tom, /shortfall: Customer rating/)
})

test('without a scorecard, the plan’s own rule is the reason', () => {
  const comparePlanIds: [string, string] = ['plan-b', 'plan-a']
  assert.equal(reasons({ comparePlanIds }).priya, 'Tickets closed: 100 is below 110, so $0.00.')
  const paid: Plan = {
    id: 'paid',
    name: 'Paid',
    type: 'actual',
    payoutsCents: Object.fromEntries(sampleScenario.performers.map(({ id }) => [id, 30_000])),
  }
  const against = { plans: [planA, paid], comparePlanIds: ['plan-a', 'paid'] as [string, string] }
  assert.equal(reasons(against).tom, '$300.00, as entered.')
})

test('a quarter is named in full, and any other period as it was typed', () => {
  const { periodBox } = summaryCopy
  const both = (period: string) => [periodInFull(period), periodBox(period)]
  assert.deepEqual(both('2026-Q3'), ['the third quarter of 2026', 'Third quarter of 2026'])
  assert.deepEqual(both(' 2027-Q1 '), ['the first quarter of 2027', 'First quarter of 2027'])
  assert.deepEqual(both('July to September'), ['July to September', 'July to September'])
  assert.deepEqual(both('2026-Q5'), ['2026-Q5', '2026-Q5'])
  assert.deepEqual(both('  '), ['this period', 'Not entered'])
})

test('the day is the reader’s own', () => {
  assert.equal(summaryCopy.day(new Date(2026, 11, 26, 23, 59)), 'December 26, 2026')
})
