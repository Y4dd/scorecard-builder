import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sampleScenario } from '../data/sampleScenario.ts'
import type { ActualPlan, Scenario } from '../types.ts'
import { amountsIn, isUnclear, newPlan, withCompared, withoutPlan } from './plans.ts'
import { validate } from './validate.ts'

const paid: ActualPlan = {
  id: 'paid',
  name: 'Last year',
  type: 'actual',
  payoutsCents: { tom: 40_000, priya: 0, mei: null, gone: 10_000 },
}
const team: Scenario = { ...sampleScenario, plans: [...sampleScenario.plans, paid] }

test('a new plan needs a name and its own figures, and a scorecard starts without a minimum', () => {
  const missing = (type: Parameters<typeof newPlan>[0]) =>
    validate({ ...team, plans: [...team.plans, newPlan(type, 'new')] }).map(
      ({ field, plan }) => plan?.id === 'new' && field,
    )
  assert.deepEqual(missing('threshold'), ['name', 'measure', 'threshold', 'payout'])
  assert.deepEqual(missing('scorecard'), ['name'])
  assert.deepEqual(missing('actual'), ['name'])
  const scorecard = newPlan('scorecard', 'new')
  assert.equal(scorecard.type === 'scorecard' && scorecard.minScore, null)
})

test('a plan can be put in either place, and the other place’s plan swaps with it', () => {
  const pairs = ([0, 1] as const).map((place) =>
    team.plans.map(({ id }) => withCompared(team, place, id).comparePlanIds),
  )
  assert.deepEqual(pairs, [
    [
      ['plan-a', 'plan-b'],
      ['plan-b', 'plan-a'],
      ['paid', 'plan-b'],
    ],
    [
      ['plan-b', 'plan-a'],
      ['plan-a', 'plan-b'],
      ['plan-a', 'paid'],
    ],
  ])
})

test('a plan has no sentence while a figure it would state is wrong', () => {
  const [threshold, scorecard] = sampleScenario.plans
  const [tom, ...rest] = sampleScenario.performers
  const unclear = (changes: Partial<Scenario>) => {
    const next = { ...team, ...changes }
    const problems = validate(next)
    assert.notEqual(problems.length, 0)
    return next.plans.filter((plan) => isUnclear(plan, problems)).map(({ id }) => id)
  }
  for (const payoutCents of [49_999.9, 412.5, -50_000, Number.NaN]) {
    const plans = [{ ...threshold, payoutCents }, scorecard, paid]
    assert.deepEqual(unclear({ plans }), ['plan-a'])
  }
  const performers = [{ ...tom, bonusOpportunityCents: 412.5 }, ...rest]
  assert.deepEqual(unclear({ performers }), ['plan-b'])
  // What is wrong elsewhere doesn't matter.
  assert.deepEqual(unclear({ name: '' }), [])
})

test('the amounts in a plan are those of people on the team, and a $0 is one', () => {
  assert.equal(amountsIn(team, paid), 2)
  assert.equal(amountsIn(team, { ...paid, payoutsCents: {} }), 0)
})

test('a removed plan leaves everything else as it was', () => {
  assert.deepEqual(withoutPlan(team, 'paid'), sampleScenario)
})
