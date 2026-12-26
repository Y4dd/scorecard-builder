import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sampleScenario } from '../data/sampleScenario.ts'
import { compare } from '../logic/compare.ts'
import type { Scenario } from '../types.ts'
import { compareCopy, nearMissMark } from './compare.ts'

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
  const { gain, lose, same } = compareCopy
  assert.deepEqual(
    [gain(1), lose(1), same(1)],
    ['1 person gains', '1 person loses', '1 stays the same'],
  )
  assert.deepEqual(
    [gain(0), lose(0), same(0)],
    ['0 people gain', '0 people lose', '0 stay the same'],
  )
})
