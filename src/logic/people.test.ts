import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sampleScenario } from '../data/sampleScenario.ts'
import type { ActualPlan, Measure, Performer, Scenario } from '../types.ts'
import {
  countOf,
  newPerformer,
  remarksOn,
  resultOf,
  withOnly,
  withPayout,
  withResult,
} from './people.ts'
import { validate } from './validate.ts'

const paid: ActualPlan = {
  id: 'paid',
  name: 'What was paid',
  type: 'actual',
  payoutsCents: { tom: 50_000, priya: 0, mei: null },
}
const team: Scenario = { ...sampleScenario, plans: [...sampleScenario.plans, paid] }
const [tom, priya, mei] = team.performers
const payouts = ({ plans }: Scenario) => (plans[2] as ActualPlan).payoutsCents

test('a new person needs only a name and an amount', () => {
  const performers = [...team.performers, newPerformer('new')]
  assert.deepEqual(
    validate({ ...team, performers }).map(({ field, performer }) => [field, performer?.id]),
    [
      ['name', 'new'],
      ['bonus', 'new'],
    ],
  )
})

test('a result is changed in place of the old one, and a blank leaves none', () => {
  const changed = withResult(team, 'tom', 'tickets', 99.5)
  assert.equal(resultOf(changed, 'tom', 'tickets'), 99.5)
  assert.equal(changed.results.length, 30)
  assert.deepEqual(validate(changed), [])

  const blank = withResult(changed, 'tom', 'tickets', null)
  assert.equal(resultOf(blank, 'tom', 'tickets'), null)
  assert.equal(blank.results.length, 29)
  assert.deepEqual(validate(blank), [])
  assert.equal(withResult(blank, 'tom', 'tickets', 0).results.length, 30)
  assert.equal(resultOf(withResult(blank, 'tom', 'tickets', 0), 'tom', 'tickets'), 0)

  const typing = withResult(team, 'tom', 'tickets', Number.NaN)
  assert.equal(resultOf(typing, 'tom', 'tickets'), Number.NaN)
  assert.deepEqual(
    validate(typing).map(({ code, performer, measure }) => [code, performer?.id, measure?.id]),
    [['notANumber', 'tom', 'tickets']],
  )
})

test('an actual payout belongs to one plan and one person', () => {
  const other = { ...paid, id: 'other', name: 'Another' }
  const changed = withPayout({ ...team, plans: [...team.plans, other] }, 'paid', 'mei', 12_345)
  assert.deepEqual(payouts(changed), { tom: 50_000, priya: 0, mei: 12_345 })
  assert.deepEqual(changed.plans[3], other)
  assert.equal(payouts(withPayout(team, 'paid', 'tom', null)).tom, null)
})

test('people go with their results and payouts, and nothing else does', () => {
  // Someone at $0 was paid nothing, which is an amount. A blank isn't.
  assert.deepEqual(countOf(team, [tom, priya, mei]), { results: 9, payouts: 2 })
  const left = withOnly(
    team,
    team.performers.filter((one) => one !== tom),
  )
  assert.equal(left.performers.length, 9)
  assert.doesNotMatch(JSON.stringify(left), /"tom"|Tom Walsh/)
  assert.deepEqual(payouts(left), { priya: 0, mei: null })
  assert.equal(left.results.length, 27)
  assert.deepEqual(validate(left), [])

  const nobody = withOnly(team, [])
  assert.deepEqual([nobody.performers, nobody.results, payouts(nobody)], [[], [], {}])
  assert.deepEqual(nobody.measures, team.measures)
  assert.deepEqual(validate(nobody), [])
})

test('what stands out in a row: no result, one that scores 0, and no amount', () => {
  const ids = (scenario: Scenario, id = 'jordan') => {
    const performer = scenario.performers.find((one) => one.id === id) as Performer
    const { missing, short, far, unpaid } = remarksOn(scenario, performer)
    assert.deepEqual(far, [])
    return [missing, short.map(({ measure }) => measure), unpaid].map((all) =>
      all.map((one) => one.id),
    )
  }
  assert.deepEqual(ids(sampleScenario, 'tom'), [[], [], []])
  assert.deepEqual(ids(sampleScenario), [[], ['solved', 'rating'], []])
  assert.deepEqual(ids(team), [[], ['solved', 'rating'], ['paid']])
  assert.deepEqual(ids(team, 'priya'), [[], [], []])
  assert.deepEqual(ids(withResult(sampleScenario, 'jordan', 'solved', null)), [
    ['solved'],
    ['rating'],
    [],
  ])
  // At the baseline it isn't short of it, although it scores 0 too.
  assert.deepEqual(ids(sampleScenario, 'alex'), [[], [], []])
})

test('a result far past the goal stands out, on either side, and not one just past the cap', () => {
  const [tickets, solved, rating] = sampleScenario.measures
  const far = (value: number, change: Partial<Measure> = {}) => {
    const measures = [tickets, solved, { ...rating, ...change }]
    const all = remarksOn(
      withResult({ ...sampleScenario, measures }, 'priya', 'rating', value),
      priya,
    )
    assert.deepEqual([all.missing, all.short], [[], []])
    return all.far.map((one) => [one.measure.id, one.value])
  }
  // From 4 to 4.6, so 5.2 would score exactly 200, and floating point must not put it above.
  assert.deepEqual(far(5.2), [])
  assert.deepEqual(far(5.21), [['rating', 5.21]])
  assert.deepEqual(far(72), [['rating', 72]])
  // The measure's own cap doesn't matter.
  assert.deepEqual(far(5.2, { cap: 500 }), [])
  assert.deepEqual(far(72, { cap: 500 }), [['rating', 72]])
  const lower = { baseline: 60, goal: 40 }
  assert.deepEqual(far(20, lower), [])
  assert.deepEqual(far(4.7, lower), [['rating', 4.7]])
  // Not while a figure is typed.
  assert.deepEqual(far(Number.NaN), [])
  assert.deepEqual(far(72, { goal: Number.NaN }), [])
  assert.deepEqual(far(72, { goal: 4 }), [])
})

test('a result as far on the other side of the baseline stands out too, and is still short of it', () => {
  const [tickets, solved, rating] = sampleScenario.measures
  const short = (value: number, change: Partial<Measure> = {}) => {
    const measures = [tickets, solved, { ...rating, ...change }]
    const all = remarksOn(
      withResult({ ...sampleScenario, measures }, 'priya', 'rating', value),
      priya,
    )
    assert.deepEqual([all.missing, all.far], [[], []])
    return all.short.map((one) => [one.measure.id, one.value, one.far])
  }
  // From 4 to 4.6, so 2.8 would score exactly -200.
  assert.deepEqual(short(2.8), [['rating', 2.8, false]])
  assert.deepEqual(short(2.79), [['rating', 2.79, true]])
  // A handling time of 5.875 minutes, written with a decimal comma.
  const lower = { baseline: 7, goal: 5.5 }
  assert.deepEqual(short(5.875, lower), [])
  assert.deepEqual(short(10, lower), [['rating', 10, false]])
  assert.deepEqual(short(5875, lower), [['rating', 5875, true]])
})

test('nothing stands out in a figure that isn’t there yet', () => {
  const [tickets, solved, rating] = sampleScenario.measures
  const jordan = sampleScenario.performers[4]
  const short = (change: Partial<Measure>, value = 58) =>
    remarksOn(
      withResult(
        { ...sampleScenario, measures: [tickets, { ...solved, ...change }, rating] },
        'jordan',
        'solved',
        value,
      ),
      jordan,
    ).short.length
  assert.equal(short({}), 2) // the rating is the other
  assert.equal(short({}, Number.NaN), 1)
  assert.equal(short({ baseline: Number.NaN }), 1)
  assert.equal(short({ goal: Number.NaN }), 1)
  assert.equal(short({ goal: 60 }, 70), 1)
  // Where lower is better, a result above the baseline is the one that scores 0.
  assert.equal(short({ baseline: 50, goal: 40 }), 2)
  assert.equal(short({ baseline: 60, goal: 40 }), 1)
})
