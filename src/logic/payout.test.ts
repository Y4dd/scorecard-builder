import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sampleScenario } from '../data/sampleScenario.ts'
import type { ActualPlan, ScorecardPlan } from '../types.ts'
import { actualPayout, planPayout, scorecardPayout } from './payout.ts'
import { scorePerson } from './score.ts'

const { measures, performers, results, plans } = sampleScenario
const [planA, planB] = plans
const scorecard = planB as ScorecardPlan
const person = performers[0]

/** A person's scores as the working would write them, the total, and what both plans pay. */
function row(name: string) {
  const performer = performers.find((p) => p.name === name) ?? assert.fail(name)
  const scored = scorePerson(measures, results, performer.id, [400, 300, 300])
  assert.ok(scored.total !== null)
  const scores = scored.scores.map(
    ({ score, belowBaseline, capped }) =>
      `${score / 10_000}${belowBaseline ? ' below' : ''}${capped ? ' capped' : ''}`,
  )
  const pays = [planA, planB].map((plan) => (planPayout(plan, performer, scored) ?? -1) / 100)
  return [name, scores.join(', '), scored.total / 10_000, ...pays]
}

// The kickoff sample (docs/decisions/kickoff.md). Tom Walsh and Priya Nair are the specification's
// acceptance tests 1 and 2.
const sample = [
  ['Tom Walsh', '120 capped, 10, 16.6667', 56, 500, 280],
  ['Priya Nair', '50, 110, 116.6667', 88, 0, 440],
  ['Mei Tan', '87.5, 75, 66.6667', 77.5, 500, 387.5],
  ['Sam Okafor', '37.5, 50, 50', 45, 0, 0],
  ['Jordan Blake', '105, 0 below, 0 below', 42, 500, 0],
  ['Luis Ortega', '70, 95, 83.3333', 81.5, 0, 407.5],
  ['Eva Lind', '12.5, 120 capped, 120 capped', 77, 0, 385],
  ['Dana Reyes', '95, 30, 33.3333', 57, 500, 285],
  ['Alex Kim', '25, 5, 0', 11.5, 0, 0],
  ['Noor Hassan', '80, 105, 100', 93.5, 500, 467.5],
] as const

for (const expected of sample) {
  test(`the sample row for ${expected[0]}`, () => assert.deepEqual(row(expected[0]), [...expected]))
}

test('120 tickets, 60% and 4.2 totals exactly 50 and pays $250', () => {
  const team = [120, 60, 4.2].map((value, i) => ({
    performerId: 'x',
    measureId: measures[i].id,
    value,
  }))
  const scored = scorePerson(measures, team, 'x', [400, 300, 300])
  assert.ok(scored.total !== null)
  assert.equal(scored.total, 500_000)
  assert.equal(planPayout(planB, person, scored), 25_000)
})

test('the scorecard minimum and cap', () => {
  const table = [
    // minimum, plan cap, total, cents
    [50, 120, 450_000, 0], // acceptance test 6
    [50, 120, 499_999, 0],
    [50, 120, 500_000, 25_000],
    [50, 120, 1_300_000, 60_000], // acceptance test 7
    [null, 120, 450_000, 22_500], // no minimum
    [null, 80, 1_000_000, 40_000],
  ] as const
  for (const [minScore, capPercent, total, cents] of table) {
    const plan = { ...scorecard, minScore, capPercent }
    assert.equal(scorecardPayout(plan, person, total), cents, `${minScore} ${capPercent} ${total}`)
  }
})

test('an actual payout is what was typed in, and nothing when blank or absent', () => {
  const paid: ActualPlan = {
    id: 'last',
    name: 'Last quarter',
    type: 'actual',
    payoutsCents: { tom: 12_345, priya: 0, mei: null },
  }
  const amounts = ['tom', 'priya', 'mei', 'sam', 'constructor'].map((id) =>
    actualPayout(paid, { ...person, id }),
  )
  assert.deepEqual(amounts, [12_345, 0, null, null, null])
})
