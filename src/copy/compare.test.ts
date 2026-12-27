import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sampleScenario } from '../data/sampleScenario.ts'
import { compare } from '../logic/compare.ts'
import type { Plan, Scenario, ScorecardPlan, ThresholdPlan } from '../types.ts'
import {
  compareCopy,
  largestLossReason,
  leftOutLines,
  nearMissMark,
  planRule,
  scaleMoney,
  sentence,
} from './compare.ts'
import { peopleCopy } from './people.ts'
import type { Words } from './terms.ts'
import { problemText } from './validate.ts'
import { weightsCopy } from './weights.ts'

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
    return words ? said(words) : undefined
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
  // Paid at the cap, all five level, with totals that differ.
  assert.equal(
    reason(planB({ minScore: null, capPercent: 40 })),
    'Total scores over 40: 40% of $500',
  )
  const jordan = sampleScenario.performers.filter(({ id }) => id === 'jordan')
  assert.equal(
    reason({ ...planB({ minScore: null, capPercent: 40 }), performers: jordan }),
    'Total score 42: 40% of $500',
  )
  assert.equal(reason({ comparePlanIds: ['plan-a', 'plan-a'] }), undefined)

  // The threshold plan second: Priya loses the most, with 100 tickets.
  const turned = { comparePlanIds: ['plan-b', 'plan-a'] as [string, string] }
  assert.equal(reason(turned), 'Result 100: under 110 pays $0')
  const [planA, scorecard] = sampleScenario.plans as [ThresholdPlan, ScorecardPlan]
  const against = (second: Partial<ThresholdPlan>, first: Plan = planA, more = {}) =>
    reason({
      ...more,
      plans: [first, { ...planA, ...second, id: 'c', name: 'Plan C' }],
      comparePlanIds: [first.id, 'c'],
    })
  assert.equal(against({ threshold: 125 }), 'Results under 125 pay $0')
  assert.equal(against({ payoutCents: 40_050 }), 'Results of 110 or more pay $400.50')
  assert.equal(against({ payoutCents: 5000 }, scorecard), 'Result 100: under 110 pays $0')
  assert.equal(
    against({ payoutCents: 5000, threshold: 100 }, scorecard),
    'Result 112: 100 or more pays $50',
  )
  const [tickets, ...others] = sampleScenario.measures
  const lower = { measures: [{ ...tickets, baseline: 120, goal: 80 }, ...others] }
  assert.equal(against({ threshold: 88 }, planA, lower), 'Results over 88 pay $0')
  assert.equal(against({ payoutCents: 1 }, planA, lower), 'Results of 110 or less pay $0.01')

  // Against what was paid.
  const paid = (payoutsCents: Record<string, number>) =>
    reason({
      plans: [planA, { id: 'c', name: 'Paid', type: 'actual', payoutsCents }],
      comparePlanIds: ['plan-a', 'c'],
    })
  assert.equal(paid({ tom: 30_000, mei: 40_000 }), 'Paid $300, as entered')
  assert.equal(paid({ tom: 30_000, mei: 30_000 }), 'Each was paid the amount entered')

  // Level, but not by the same way: Tom is under the minimum, and Mei has a smaller bonus at the cap.
  const tomAndMei = sampleScenario.performers.filter(({ id }) => ['tom', 'mei'].includes(id))
  const level = (bonusOpportunityCents: number, change: object) =>
    reason({
      ...planB(change),
      performers: tomAndMei.map((one) =>
        one.id === 'mei' ? { ...one, bonusOpportunityCents } : one,
      ),
    })
  assert.equal(level(0, { minScore: 60 }), 'Not all for the same reason')
  assert.equal(
    level(100_000, { minScore: null, capPercent: 0 }),
    'Total scores over 0: 0% of each bonus',
  )
})

const said = (words: Words) =>
  words.map((part) => (typeof part === 'string' ? part : part[1])).join('')

test('each kind of plan says what it pays', () => {
  const [planA, planB] = sampleScenario.plans as [ThresholdPlan, ScorecardPlan]
  const rule = (plan: Plan, changes: Partial<Scenario> = {}) =>
    said(planRule(plan, { ...sampleScenario, ...changes }))
  const [tickets, ...others] = sampleScenario.measures
  assert.equal(
    rule(
      { ...planA, threshold: -12_500.5 },
      { measures: [{ ...tickets, goal: -20_000 }, ...others] },
    ),
    'Plan A pays $500 when Tickets closed is −12,500.5 or less, and nothing above that.',
  )
  assert.equal(
    rule({ ...planB, minScore: null, capPercent: 80 }),
    'Plan B pays the total score as a percentage of $500, up to an 80% cap.',
  )
  assert.equal(rule({ ...planB, minScore: 0 }), rule({ ...planB, minScore: null }))
  const [tom, ...team] = sampleScenario.performers
  const each =
    'Plan B pays the total score as a percentage of each person’s bonus opportunity, up to a 120% cap, and nothing below a minimum of 50.'
  assert.equal(rule(planB, { performers: [{ ...tom, bonusOpportunityCents: 1 }, ...team] }), each)
  assert.equal(rule(planB, { performers: [] }), each)
  assert.equal(
    rule({ id: 'c', name: 'Paid in June', type: 'actual', payoutsCents: {} }),
    'Paid in June is what each person was paid, as entered.',
  )

  // Half typed, as on the Plans screen: no sentence, rather than one with a gap or a wrong rule.
  const nothing = Number.NaN
  assert.equal(rule({ ...planA, measureId: '' }), '')
  assert.equal(rule({ ...planA, name: ' ' }), '')
  // Its measure is half typed: which way is better isn't known yet.
  for (const change of [{ goal: nothing }, { baseline: nothing }, { goal: 80 }, { name: '' }]) {
    assert.equal(rule(planA, { measures: [{ ...tickets, ...change }, ...others] }), '')
  }
  assert.equal(rule({ ...planA, threshold: nothing }), '')
  assert.equal(rule({ ...planA, payoutCents: nothing }), '')
  assert.equal(rule({ ...planB, capPercent: nothing }), '')
  assert.equal(rule({ ...planB, minScore: nothing }), '')
  assert.equal(rule(planB, { performers: [{ ...tom, bonusOpportunityCents: nothing }] }), '')
})

test('the first sentence, for each kind of plan and a team’s own period', () => {
  const [planA, planB] = sampleScenario.plans as [ThresholdPlan, ScorecardPlan]
  const paid: Plan = { id: 'c', name: 'Paid', type: 'actual', payoutsCents: {} }
  const own = { ...sampleScenario, period: ' Q3 2026 ' }
  const lead = (first: Plan, second: Plan, scenario = own) =>
    compareCopy.lead([first, second], scenario, compareCopy.period(scenario, false))
  assert.equal(
    lead(paid, planB),
    'If Q3 2026 repeated, with a scorecard of 3 measures (Plan B) in place of what was paid (Paid):',
  )
  assert.equal(
    lead(planA, paid),
    'If Q3 2026 repeated, with what was paid (Paid) in place of a bonus on Tickets closed alone (Plan A):',
  )
  assert.equal(
    lead(planB, { ...planB, name: 'Plan C' }),
    'If Q3 2026 repeated, with Plan C in place of Plan B (each a scorecard of 3 measures):',
  )
  const [tickets, ...others] = sampleScenario.measures
  const alone = [
    { ...tickets, weightTenths: 1000 },
    ...others.map((one) => ({ ...one, weightTenths: 0 })),
  ]
  assert.equal(
    lead(planA, planB, { ...own, period: ' ', measures: alone }),
    'If this period repeated, with a scorecard of 1 measure (Plan B) in place of a bonus on Tickets closed alone (Plan A):',
  )
  // As a copy of the sample has it.
  assert.match(lead(planA, planB, sampleScenario), /^If the third quarter of 2026 repeated, /)
})

test('several level for the biggest change are counted, never one of them named', () => {
  const [one, two] = sampleScenario.performers
  const level = (...moves: [number, number][]) =>
    weightsCopy
      .changed(moves.map(([from, to], i) => ({ performer: [one, two][i], from, to })))
      .join('')
  assert.equal(level([-50_000, -23_750]), 'Tom Walsh: −$500.00 to −$237.50')
  assert.equal(level([-50_000, -20_000], [0, 30_000]), '2 people, +$300.00 each')
  assert.equal(level([-50_000, -20_000], [0, -30_000]), '2 people, $300.00 each, up or down')
})

test('who is left out, by what is missing', () => {
  const paid: Plan = {
    id: 'c',
    name: 'Paid',
    type: 'actual',
    payoutsCents: Object.fromEntries(
      sampleScenario.performers.flatMap(({ id }) =>
        id === 'eva' || id === 'tom' ? [] : [[id, 0]],
      ),
    ),
  }
  const gone = ['tom rating', 'mei rating', 'sam rating', 'sam solved', 'sam tickets']
  const { leftOut } = compare(
    {
      ...sampleScenario,
      results: sampleScenario.results.filter(
        ({ performerId, measureId }) => !gone.includes(`${performerId} ${measureId}`),
      ),
      plans: [paid, ...sampleScenario.plans],
      comparePlanIds: ['c', 'plan-b'],
    },
    weights,
  )
  assert.deepEqual(leftOutLines(leftOut), [
    'No result for Customer rating, and no amount entered for Paid: Tom Walsh.',
    'No result for Customer rating: Mei Tan.',
    'No result for Tickets closed, Solved first time, and Customer rating: Sam Okafor.',
    'No amount entered for Paid: Eva Lind.',
  ])
  assert.deepEqual(leftOutLines(leftOut.map((one) => ({ ...one, missing: [], unpaid: [paid] }))), [
    'No amount entered for Paid: Tom Walsh, Mei Tan, Sam Okafor, and Eva Lind.',
  ])
})

test('a sentence that ends with a name has one period, whatever the name ends with', () => {
  const named = (name: string) => ({ ...sampleScenario.measures[0], name })
  const performer = { ...sampleScenario.performers[0], name: 'Person 5, Jr. ' }
  assert.deepEqual(leftOutLines([{ performer, missing: [named('Calls')], unpaid: [] }]), [
    'No result for Calls: Person 5, Jr.',
  ])
  assert.equal(
    peopleCopy.incomplete([named('Calls per hr.')]),
    'Incomplete, so left out of both plans: no result for Calls per hr.',
  )
  assert.equal(
    problemText({ code: 'nameTwice', field: 'name', performer }),
    'Two or more people are named Person 5, Jr. Give each a name of its own.',
  )
  assert.equal(sentence('no result for Solved?'), 'no result for Solved?')
})

test('large amounts are short along the chart’s scale', () => {
  assert.equal(scaleMoney(20_000, 60_000), '$200')
  assert.equal(scaleMoney(250, 750), '$2.50')
  assert.equal(scaleMoney(1_250_000, 2_500_000), '$12.5K')
  assert.equal(scaleMoney(0, 2_500_000), '$0')
})
