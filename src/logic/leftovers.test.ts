import assert from 'node:assert/strict'
import { test } from 'node:test'
import { copyOfSample } from '../data/sampleScenario.ts'
import type { Scenario } from '../types.ts'
import { leftovers } from './leftovers.ts'
import { withOnly, withResult } from './people.ts'

const mine = copyOfSample('Mine')
const [tickets, solved, rating] = mine.measures
const [planA, planB] = mine.plans
const left = (changes: Partial<Scenario>) => {
  const { measures, people, plan } = leftovers({ ...mine, ...changes })
  return [measures, people, plan?.name]
}

test('all of a new copy is the sample’s, and a name or a weight changes nothing about that', () => {
  assert.deepEqual(left({}), [true, 10, 'Plan A'])
  const measures = [{ ...tickets, weightTenths: 500 }, { ...solved, weightTenths: 200 }, rating]
  assert.deepEqual(left({ name: 'North desk', period: '2026-Q4', measures }), [true, 10, 'Plan A'])
})

test('the measures are the team’s own once one is typed over or gone', () => {
  assert.equal(left({ measures: [{ ...tickets, goal: 125 }, solved, rating] })[0], false)
  assert.equal(left({ measures: [{ ...tickets, name: 'Revenue' }, solved, rating] })[0], false)
  assert.equal(left({ measures: [solved, rating] })[0], false)
  // One more beside the sample's three doesn't make those the team's.
  assert.equal(left({ measures: [...mine.measures, { ...tickets, id: 'new' }] })[0], true)
})

test('people are counted until each has another name and another result, or is gone', () => {
  const [tom, ...others] = mine.performers
  // Only the names typed over: every figure is still the sample's.
  const renamed = { ...mine, performers: [{ ...tom, name: 'Ana Souza' }, ...others] }
  assert.equal(leftovers(renamed).people, 10)
  assert.equal(leftovers(withResult(renamed, tom.id, tickets.id, 131)).people, 9)
  assert.equal(leftovers(withResult(renamed, tom.id, tickets.id, null)).people, 9)
  assert.equal(leftovers(withResult(mine, tom.id, tickets.id, 131)).people, 10)
  // Without any of the sample's measures, nothing but the name is left of anybody.
  const measures = [{ ...tickets, id: 'new', weightTenths: 1000 }]
  assert.equal(leftovers({ ...renamed, measures, results: [] }).people, 9)
  assert.equal(leftovers(withOnly(mine, [tom])).people, 1)
  // Somebody of the same name who came with a file.
  assert.equal(left({ performers: [{ ...tom, id: 'new' }] })[1], 0)
})

test('Plan A is the sample’s while its rule is untouched and it is compared', () => {
  assert.ok(planA.type === 'threshold')
  // After the measure it pays on is typed over, it is still the sample's rule.
  assert.equal(left({ measures: [{ ...tickets, name: 'Revenue' }] })[2], 'Plan A')
  // Nor is it the team's once it pays on another measure: 110 and $500 were set for the sample's.
  assert.equal(left({ plans: [{ ...planA, measureId: solved.id }, planB] })[2], 'Plan A')
  assert.equal(left({ plans: [{ ...planA, name: 'Current' }, planB] })[2], 'Current')
  assert.equal(left({ plans: [{ ...planA, threshold: 120 }, planB] })[2], undefined)
  assert.equal(left({ plans: [{ ...planA, payoutCents: 40_000 }, planB] })[2], undefined)
  const paid = { id: 'paid', name: 'Current bonus', type: 'actual', payoutsCents: {} } as const
  const plans = [planA, planB, paid]
  assert.equal(left({ plans, comparePlanIds: ['paid', planB.id] })[2], undefined)
  assert.equal(left({ plans })[2], 'Plan A')
})

test('the bonus opportunity is the sample’s while nobody’s is changed and the current plan pays another amount', () => {
  assert.ok(planA.type === 'threshold')
  const pays300 = { ...planA, payoutCents: 30_000 }
  const bonus = (changes: Partial<Scenario>) => leftovers({ ...mine, ...changes }).bonusCents
  assert.equal(bonus({ plans: [pays300, planB] }), 50_000)
  // The same amount as the plan's: the team may well pay that. Plan A says so itself while it is untouched.
  assert.equal(bonus({}), undefined)
  assert.equal(bonus({ plans: [{ ...planA, threshold: 100 }, planB] }), undefined)

  // Names and results of their own change nothing about it. One other amount does.
  const [tom, ...others] = mine.performers.map((one, i) => ({ ...one, name: `Colleague ${i}` }))
  const team = { plans: [pays300, planB], results: [] }
  assert.equal(bonus({ ...team, performers: [tom, ...others] }), 50_000)
  const typed = { ...tom, bonusOpportunityCents: 60_000 }
  assert.equal(bonus({ ...team, performers: [typed, ...others] }), undefined)
  // Somebody new doesn't. Without anybody who came with the sample, every amount is the team's own.
  const added = { ...typed, id: 'new' }
  assert.equal(bonus({ ...team, performers: [tom, added] }), 50_000)
  assert.equal(bonus({ ...team, performers: [{ ...tom, id: 'new' }] }), undefined)
  assert.equal(bonus({ ...team, performers: [] }), undefined)

  // Beside what people were paid, there is no plan with an amount of its own.
  const paid = { id: 'paid', name: 'Current bonus', type: 'actual', payoutsCents: {} } as const
  const plans = [pays300, planB, paid]
  assert.equal(bonus({ plans, comparePlanIds: ['paid', planB.id] }), 50_000)
  // No scorecard is compared, so no result rests on it.
  assert.equal(bonus({ plans, comparePlanIds: ['paid', planA.id] }), undefined)
})
