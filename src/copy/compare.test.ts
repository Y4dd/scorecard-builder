import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sampleScenario } from '../data/sampleScenario.ts'
import { compare } from '../logic/compare.ts'
import type { Plan, Scenario } from '../types.ts'
import { compareCopy, largestLossReason, nearMissMark } from './compare.ts'

// The sample's own marks are checked on the page (e2e/compare.spec.ts). These are cases it lacks.
const weights = [400, 300, 300]

/** What is said about Sam's near-misses in a changed sample. */
function samsMarks(changes: Partial<Scenario>) {
  const { people, plans } = compare({ ...sampleScenario, ...changes }, weights)
  const sam = people.find(({ performer }) => performer.id === 'sam')
  assert.ok(sam)
  return sam.nearMisses.map((miss) => nearMissMark(miss, sam, plans))
}

test('a near-miss worth nothing says what the plan pays, not that money was lost', () => {
  const performers = sampleScenario.performers.map((p) => ({ ...p, bonusOpportunityCents: 0 }))
  assert.deepEqual(samsMarks({ performers }), [
    'Near-miss under Plan B: a total score of 45 is 5 below the minimum of 50. Without the minimum, it would pay $0.00.',
  ])
})

test('when lower is better, a near-miss is above the threshold', () => {
  const [tickets, ...others] = sampleScenario.measures
  const minutes = { ...tickets, name: 'Minutes per ticket', baseline: 100, goal: 60 }
  const [planA, planB] = sampleScenario.plans
  const marks = samsMarks({
    measures: [minutes, ...others],
    plans: [{ ...planA, threshold: 93.5 } as typeof planA, planB],
  })
  assert.equal(
    marks[0],
    'Near-miss under Plan A: Minutes per ticket at 95 is 1.5 above the 93.5 that pays $500.00.',
  )
})

test('one person is counted in the singular', () => {
  const { gain, lose } = compareCopy
  assert.deepEqual([gain(1), lose(1)], ['1 person gains', '1 person loses'])
  assert.deepEqual([gain(0), lose(0)], ['0 people gain', '0 people lose'])
})

test('why the largest loss is what it is, on one line', () => {
  const reason = (changes: Partial<Scenario> = {}, at = weights) => {
    const { largestLosses, plans } = compare({ ...sampleScenario, ...changes }, at)
    const words = largestLossReason(largestLosses, plans)
    return words?.map((part) => (typeof part === 'string' ? part : part[1])).join('')
  }
  const planB = (change: object) => ({
    plans: sampleScenario.plans.map((plan) =>
      plan.type === 'scorecard' ? ({ ...plan, ...change } as Plan) : plan,
    ),
  })
  // Totals at 40/30/30 are in docs/decisions/kickoff.md: Jordan has 42 and Tom 56.
  assert.equal(reason(), 'Total score 42: under 50 pays $0')
  assert.equal(reason(planB({ minScore: 40 })), 'Total score 42: 42% of $500')
  assert.equal(reason(planB({ minScore: 57 })), 'Total scores under 57 pay $0')
  // Paid at the cap, all five level: their totals differ, so there is no one figure to give.
  assert.equal(reason(planB({ minScore: null, capPercent: 40 })), undefined)
  const jordan = sampleScenario.performers.filter(({ id }) => id === 'jordan')
  assert.equal(
    reason({ ...planB({ minScore: null, capPercent: 40 }), performers: jordan }),
    'Total score 42: 40% of $500',
  )
  assert.equal(reason({ comparePlanIds: ['plan-a', 'plan-a'] }), undefined)
  assert.equal(reason({ comparePlanIds: ['plan-b', 'plan-a'] }), undefined)
})
