import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sampleScenario } from '../data/sampleScenario.ts'
import type { Plan, Result, Scenario, ScorecardPlan, ThresholdPlan } from '../types.ts'
import { biggestChange, compare, type PersonComparison } from './compare.ts'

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
  // Nobody can total more than the measures' caps of 120 allow.
  assert.equal(compare(withB({ capPercent: 1000 }), start).mostCents, 60_000)
  assert.equal(compare(withB({ capPercent: 80 }), start).mostCents, 50_000)
})

test('the most the plans can cost stays the same at any weights, whatever the measures’ caps', () => {
  const [tickets, ...others] = sampleScenario.measures
  const scenario = {
    ...withB({ capPercent: 200 }),
    measures: [{ ...tickets, cap: 150 }, ...others.map((measure) => ({ ...measure, cap: 100 }))],
  }
  const at = (...weights: number[]) => compare(scenario, weights)
  assert.deepEqual([at(1000, 0, 0).maxCosts[1], at(0, 500, 500).maxCosts[1]], [750_000, 500_000])
  for (const weights of [[1000, 0, 0], [0, 500, 500], start]) {
    assert.equal(at(...weights).mostCostCents, 750_000)
  }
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
    leftOut.map((l) => [l.performer.name, l.missing.map(({ id }) => id), l.unpaid]),
    [['Tom Walsh', ['rating'], []]],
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
    against.leftOut.map((l) => [l.performer.name, l.missing, l.unpaid]),
    [['Tom Walsh', [], [paid]]],
  )
  assert.deepEqual(against.costs, [630_000, 237_250])
  assert.equal(against.mostCents, 70_000) // above the scorecard's $600
  assert.equal(against.mostCostCents, 630_000) // nine people, above the scorecard’s $5,400
  assert.equal(compare({ ...sampleScenario, plans }, start).people.length, 10)
})

test('with nobody to compare, the figures are zero', () => {
  const paid: Plan = { id: 'last', name: 'Last quarter', type: 'actual', payoutsCents: {} }
  const scenario: Scenario = { ...sampleScenario, plans: [paid], comparePlanIds: ['last', 'last'] }
  const { people, costs, mostCents } = compare(scenario, start)
  assert.deepEqual([people, costs, mostCents], [[], [0, 0], 0])
})

const [planA, planB] = sampleScenario.plans as [ThresholdPlan, ScorecardPlan]
const sample = () => compare(sampleScenario, start)
const named = <T extends { performer: { name: string } }>(people: T[], name: string) =>
  people.find((p) => p.performer.name === name) ?? assert.fail(name)
/** The sample with Plan A or Plan B changed. */
const withA = (changes: Partial<ThresholdPlan>) => ({
  ...sampleScenario,
  plans: [{ ...planA, ...changes }, planB],
})
const withB = (changes: Partial<ScorecardPlan>) => ({
  ...sampleScenario,
  plans: [planA, { ...planB, ...changes }],
})
const nearMisses = (scenario: Scenario, weights = start) =>
  compare(scenario, weights).people.flatMap(({ performer, nearMisses }) =>
    nearMisses.map((near) => [performer.name, near.plan, near.points / 10_000, near.wouldPayCents]),
  )
const flagged = (scenario: Scenario) =>
  compare(scenario, start)
    .people.filter((p) => p.highScorerWhoLoses)
    .map((p) => p.performer.name)

const differences = (people: PersonComparison[]) =>
  people.map(({ performer, difference }) => [performer.name, difference])

test('the figures under the kickoff sample table', () => {
  const { counts, largestGains, largestLosses, costs, atGoalCosts, maxCosts } = sample()
  assert.deepEqual(counts, { gain: 3, lose: 5, same: 2 })
  assert.deepEqual(differences(largestGains), [['Priya Nair', 44_000]])
  assert.deepEqual(differences(largestLosses), [['Jordan Blake', -50_000]])
  assert.deepEqual(costs, [250_000, 265_250])
  assert.deepEqual(atGoalCosts, [500_000, 500_000])
  assert.deepEqual(maxCosts, [500_000, 600_000])
})

test('without the minimum, Plan B costs $3,145.00, and five gain and five lose', () => {
  const { costs, counts } = compare(withB({ minScore: null }), start)
  assert.equal(costs[1], 314_500)
  assert.deepEqual(counts, { gain: 5, lose: 5, same: 0 })
})

test('Sam Okafor and Luis Ortega are the two near-misses', () => {
  // $0 instead of $500 for Luis, 2 tickets short; $0 instead of $225 for Sam.
  assert.deepEqual(nearMisses(sampleScenario), [
    ['Luis Ortega', 0, 5, 50_000],
    ['Sam Okafor', 1, 5, 22_500],
  ])
  const luis = named(sample().people, 'Luis Ortega').rules[0]
  assert.ok(luis.type === 'threshold')
  assert.deepEqual([luis.reached, luis.result.value, luis.shortBy], [false, 108, 2])
})

test('5 points short is near, a hair more is not', () => {
  // Sam totals 45 and Luis's 108 tickets score 70.
  assert.deepEqual(nearMisses(withB({ minScore: 50.0001 })), [['Luis Ortega', 0, 5, 50_000]])
  assert.deepEqual(nearMisses(withA({ threshold: 110.0004 })), [['Sam Okafor', 1, 5, 22_500]])
})

test('a near-miss when lower is better, on the raw score, with an exact gap', () => {
  const [tickets, solved, rating] = sampleScenario.measures
  const lower = { ...tickets, baseline: 120, goal: 80 }
  const scenario = { ...withA({ threshold: 93 }), measures: [lower, solved, rating] }
  const sam = named(compare(scenario, start).people, 'Sam Okafor')
  assert.deepEqual(sam.nearMisses[0], { plan: 0, points: 50_000, wouldPayCents: 50_000 })
  assert.ok(sam.rules[0].type === 'threshold')
  assert.equal(sam.rules[0].shortBy, 2)

  // 4.6 − 4.5 is not 0.1 in floating point.
  const rated = named(
    compare(withA({ measureId: 'rating', threshold: 4.53 }), start).people,
    'Luis Ortega',
  )
  assert.ok(rated.rules[0].type === 'threshold')
  assert.equal(rated.rules[0].shortBy, 0.03)
  // A threshold at the baseline: a result far below it is not near, though both score 0.
  const far = withA({ threshold: 80 })
  far.results = far.results.map((r) =>
    r.performerId === 'alex' && r.measureId === 'tickets' ? { ...r, value: 40 } : r,
  )
  assert.deepEqual(named(compare(far, start).people, 'Alex Kim').nearMisses, [])
})

test('only Noor Hassan is a high scorer who loses, and a tie at the cut-off counts for all', () => {
  assert.deepEqual(flagged(sampleScenario), ['Noor Hassan'])
  // Three of ten is the top quarter. Mei's results made equal to Luis's, third and fourth tie.
  const tied = withA({ threshold: 100 })
  tied.results = tied.results.map((r) =>
    r.performerId === 'mei'
      ? { ...r, value: { tickets: 108, solved: 79, rating: 4.5 }[r.measureId] as number }
      : r,
  )
  assert.deepEqual(flagged(tied).sort(), ['Luis Ortega', 'Mei Tan', 'Noor Hassan', 'Priya Nair'])
})

test('a total that nobody is below is not a high one', () => {
  const alone = sampleScenario.performers.filter(({ id }) => id === 'jordan')
  assert.deepEqual(flagged({ ...sampleScenario, performers: alone }), [])
  assert.deepEqual(flagged({ ...sampleScenario, performers: sampleScenario.performers.slice(4) }), [
    'Noor Hassan',
  ])
})

test('each person carries the results and how each plan came to its amount', () => {
  const jordan = named(sample().people, 'Jordan Blake')
  assert.deepEqual(
    jordan.scores.map((s) => [s.measure.id, s.value, s.score, s.belowBaseline]),
    [
      ['tickets', 122, 1_050_000, false],
      ['solved', 58, 0, true],
      ['rating', 3.9, 0, true],
    ],
  )
  const [a, b] = jordan.rules
  assert.ok(a.type === 'threshold')
  assert.deepEqual([a.reached, a.result.measure.id, a.shortBy], [true, 'tickets', 0])
  assert.deepEqual(b, { type: 'scorecard', belowMinimum: true, atPlanCap: false })

  const capped = named(compare(withB({ capPercent: 80 }), start).people, 'Priya Nair')
  assert.deepEqual(capped.rules[1], { type: 'scorecard', belowMinimum: false, atPlanCap: true })

  // The pair the other way round: the loser's second plan is the threshold one.
  const reversed = compare({ ...sampleScenario, comparePlanIds: ['plan-b', 'plan-a'] }, start)
  const priya = named(reversed.people, 'Priya Nair')
  assert.equal(priya.difference, -44_000)
  assert.deepEqual(
    priya.rules.map((rule) => rule.type),
    ['scorecard', 'threshold'],
  )
  assert.deepEqual(nearMisses({ ...sampleScenario, comparePlanIds: ['plan-b', 'plan-a'] })[0], [
    'Sam Okafor',
    0,
    5,
    22_500,
  ])
})

test('at goal and at most follow each plan rule, with the weights in use', () => {
  const goal = (scenario: Scenario) => compare(scenario, start).atGoalCosts
  assert.deepEqual(goal(withA({ threshold: 130 })), [0, 500_000])
  assert.deepEqual(goal(withB({ minScore: 110, capPercent: 120 })), [500_000, 0])
  assert.deepEqual(goal(withB({ capPercent: 80 })), [500_000, 400_000])
  assert.deepEqual(compare(withA({ threshold: 130 }), start).maxCosts, [500_000, 600_000])

  // Caps of 150, 120 and 120 make 132% the most anyone can total, under a plan cap of 200.
  const [tickets, ...others] = sampleScenario.measures
  const scenario = {
    ...withB({ capPercent: 200 }),
    measures: [{ ...tickets, cap: 150 }, ...others],
  }
  assert.deepEqual(compare(scenario, start).maxCosts, [500_000, 660_000])
  assert.deepEqual(compare(scenario, [1000, 0, 0]).maxCosts, [500_000, 750_000])
})

test('a plan warns when it pays only on measures that count volume, with the weights in use', () => {
  assert.deepEqual(sample().volumeOnly, [true, false])
  assert.deepEqual(compare(sampleScenario, [1000, 0, 0]).volumeOnly, [true, true])
  assert.deepEqual(compare(sampleScenario, [0, 1000, 0]).volumeOnly, [true, false])
  assert.deepEqual(compare(withA({ measureId: 'rating' }), start).volumeOnly, [false, false])
})

test('actual payouts have no rule: no at-goal or maximum cost and no warning', () => {
  const last: Plan = {
    id: 'last',
    name: 'Last quarter',
    type: 'actual',
    payoutsCents: Object.fromEntries(sampleScenario.performers.map((p) => [p.id, 30_000])),
  }
  const scenario: Scenario = {
    ...sampleScenario,
    plans: [last, planB],
    comparePlanIds: ['last', 'plan-b'],
  }
  const { atGoalCosts, maxCosts, volumeOnly, people } = compare(scenario, start)
  assert.deepEqual(atGoalCosts, [null, 500_000])
  assert.deepEqual(maxCosts, [null, 600_000])
  assert.deepEqual(volumeOnly, [false, false])
  assert.deepEqual(named(people, 'Jordan Blake').rules[0], { type: 'actual' })
  assert.deepEqual(named(people, 'Jordan Blake').nearMisses, [])
})

test('someone Incomplete is in none of the three costs', () => {
  const results = sampleScenario.results.filter((r) => r.performerId !== 'tom')
  const { costs, atGoalCosts, maxCosts } = compare({ ...sampleScenario, results }, start)
  assert.deepEqual(costs, [200_000, 237_250])
  assert.deepEqual(atGoalCosts, [450_000, 450_000])
  assert.deepEqual(maxCosts, [450_000, 540_000])
})

test('everyone level with the largest gain or loss is in it', () => {
  // Tom's total is 45.3333 and Jordan's 31.5, both under the minimum of 50.
  const low = compare(sampleScenario, [300, 350, 350])
  assert.deepEqual(differences(low.largestLosses), [
    ['Tom Walsh', -50_000],
    ['Jordan Blake', -50_000],
  ])
  const swapped = compare(
    { ...sampleScenario, comparePlanIds: ['plan-b', 'plan-a'] },
    [300, 350, 350],
  )
  assert.deepEqual(differences(swapped.largestGains), [
    ['Tom Walsh', 50_000],
    ['Jordan Blake', 50_000],
  ])
})

test('the biggest change between two sets of weights, up or down', () => {
  const change = (weights: number[], scenario = sampleScenario) =>
    biggestChange(compare(scenario, start), compare(scenario, weights)).map((one) => [
      one.performer.name,
      one.from,
      one.to,
    ])
  // By hand, at 50/25/25: Jordan's total goes from 42, which pays nothing, to 52.5.
  assert.deepEqual(change([500, 250, 250]), [['Jordan Blake', -50_000, -23_750]])
  // At 30/35/35 Tom's goes from 56 to under the minimum.
  assert.deepEqual(change([300, 350, 350]), [['Tom Walsh', -22_000, -50_000]])
  assert.deepEqual(change([...start]), [])
  // Everyone level counts, also from different starts. 130 and 128 tickets both score the cap of 120,
  // and only 130 reaches this threshold. The total goes from 48, which pays nothing, to 60.
  const jordans = (id: string, tickets: number) => (one: Result) =>
    one.performerId === id
      ? { ...one, value: { tickets, solved: 58, rating: 3.9 }[one.measureId] as number }
      : one
  const results = sampleScenario.results.map(jordans('mei', 130)).map(jordans('luis', 128))
  const plans = [{ ...planA, threshold: 129 }, planB]
  assert.deepEqual(change([500, 250, 250], { ...sampleScenario, results, plans }), [
    ['Luis Ortega', 0, 30_000],
    ['Mei Tan', -50_000, -20_000],
  ])
})

test('nobody gaining or losing leaves no largest gain or loss', () => {
  const same = compare({ ...sampleScenario, comparePlanIds: ['plan-a', 'plan-a'] }, start)
  assert.deepEqual(same.counts, { gain: 0, lose: 0, same: 10 })
  assert.deepEqual([same.largestGains, same.largestLosses], [[], []])
  assert.deepEqual(flagged({ ...sampleScenario, comparePlanIds: ['plan-a', 'plan-a'] }), [])
})
