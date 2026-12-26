import assert from 'node:assert/strict'
import { test } from 'node:test'
import { problemText } from '../copy/validate.ts'
import { sampleScenario } from '../data/sampleScenario.ts'
import type { Measure, Plan, Scenario, ScorecardPlan, ThresholdPlan } from '../types.ts'
import { validate } from './validate.ts'

const [planA, planB] = sampleScenario.plans as [ThresholdPlan, ScorecardPlan]
const messages = (changes: Partial<Scenario>) =>
  validate({ ...sampleScenario, ...changes }).map(problemText)

/** The sample with its first measure changed. */
const tickets = (changes: Partial<Measure>) => {
  const [first, ...rest] = sampleScenario.measures
  return { measures: [{ ...first, ...changes }, ...rest] }
}
const a = (changes: Partial<ThresholdPlan>) => ({ plans: [{ ...planA, ...changes }, planB] })
const b = (changes: Partial<ScorecardPlan>) => ({ plans: [planA, { ...planB, ...changes }] })
const paid = (tom: number | null): { plans: Plan[] } => ({
  plans: [{ id: 'last', name: 'Last quarter', type: 'actual', payoutsCents: { tom } }],
})

test('the sample has no problems', () => assert.deepEqual(messages({}), []))

test('figures at the limits are allowed', () => {
  const allowed = [
    tickets({ cap: 100 }),
    tickets({ cap: 100.1234 }),
    b({ minScore: null }),
    b({ minScore: 120, capPercent: 120 }),
    b({ minScore: 0, capPercent: 0 }),
    a({ payoutCents: 0 }),
    paid(null),
  ]
  for (const changes of allowed) assert.deepEqual(messages(changes), [], JSON.stringify(changes))
})

const refused: [Partial<Scenario>, ...string[]][] = [
  // Acceptance test 8.
  [tickets({ weightTenths: 300 }), 'The weights total 90%. They must total 100%.'],
  [
    { measures: [] },
    'The weights total 0%. They must total 100%.',
    'Plan A: choose a measure for the threshold.',
  ],
  // Acceptance test 9.
  [tickets({ goal: 80 }), 'Tickets closed: the goal can’t be the same as the baseline.'],
  [
    tickets({ weightTenths: 400.5 }),
    'Tickets closed: the weight must be from 0% to 100%, with at most 1 decimal.',
  ],
  [
    tickets({ weightTenths: -1 }),
    'Tickets closed: the weight must be from 0% to 100%, with at most 1 decimal.',
  ],
  [tickets({ cap: 99.9999 }), 'Tickets closed: the cap must be 100 or more.'],
  [tickets({ cap: 100.12345 }), 'Tickets closed: the cap can have at most 4 decimals.'],
  [tickets({ cap: Number.POSITIVE_INFINITY }), 'Tickets closed: the cap must be a number.'],
  [tickets({ baseline: Number.NaN }), 'Tickets closed: the baseline must be a number.'],
  [tickets({ goal: Number.NaN }), 'Tickets closed: the goal must be a number.'],
  [b({ minScore: 120.5 }), 'Plan B: the minimum score can’t be above the cap.'],
  [b({ minScore: 0.1 + 0.2 }), 'Plan B: the minimum score can have at most 4 decimals.'],
  [b({ minScore: Number.NaN }), 'Plan B: the minimum score must be a number.'],
  [b({ capPercent: 120.00001 }), 'Plan B: the cap can have at most 4 decimals.'],
  [b({ capPercent: Number.NaN }), 'Plan B: the cap must be a number.'],
  [b({ minScore: null, capPercent: -1 }), 'Plan B: the cap can’t be below 0%.'],
  [a({ threshold: Number.NaN }), 'Plan A: the threshold must be a number.'],
  [a({ measureId: 'gone' }), 'Plan A: choose a measure for the threshold.'],
  [a({ payoutCents: -1 }), 'Plan A: the payout must be $0 or more, in whole cents.'],
  [paid(100.5), 'Last quarter, Tom Walsh: the actual payout must be $0 or more, in whole cents.'],
  [
    { performers: [{ ...sampleScenario.performers[0], bonusOpportunityCents: -100 }] },
    'Tom Walsh: the bonus opportunity must be $0 or more, in whole cents.',
  ],
  [
    { results: [{ performerId: 'tom', measureId: 'solved', value: Number.NaN }] },
    'Tom Walsh, Solved first time: the result must be a number.',
  ],
]

for (const [changes, ...expected] of refused) {
  test(`refused: ${expected.join(' ')}`, () => assert.deepEqual(messages(changes), expected))
}
