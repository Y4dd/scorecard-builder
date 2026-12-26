import assert from 'node:assert/strict'
import { test } from 'node:test'
import { problemText } from '../copy/validate.ts'
import { sampleScenario } from '../data/sampleScenario.ts'
import type { Measure, Performer, Plan, Scenario, ScorecardPlan, ThresholdPlan } from '../types.ts'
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
  plans: [
    planA,
    planB,
    { id: 'last', name: 'Last quarter', type: 'actual', payoutsCents: { tom } },
  ],
})
/** The sample with its first person changed. */
const tom = (changes: Partial<Performer>) => {
  const [first, ...rest] = sampleScenario.performers
  return { performers: [{ ...first, ...changes }, ...rest] }
}
/** The sample with one more result. */
const result = (performerId: string, measureId: string) => ({
  results: [...sampleScenario.results, { performerId, measureId, value: 1 }],
})

test('the sample has no problems', () => assert.deepEqual(messages({}), []))

test('figures at the limits are allowed', () => {
  const allowed = [
    { period: '' }, // Compare words it as "this period"
    tickets({ cap: 100 }),
    tickets({ baselinePeriods: 1 }),
    tickets({ cap: 100.1234 }),
    b({ minScore: null }),
    b({ minScore: 120, capPercent: 120 }),
    b({ minScore: 0, capPercent: 0 }),
    a({ payoutCents: 0 }),
    paid(null),
    { performers: [], results: [] },
    { comparePlanIds: ['plan-b', 'plan-a'] } satisfies Partial<Scenario>,
  ]
  for (const changes of allowed) assert.deepEqual(messages(changes), [], JSON.stringify(changes))
})

const refused: [Partial<Scenario>, ...string[]][] = [
  // Acceptance test 8.
  [tickets({ weightTenths: 300 }), 'The weights total 90%. They must total 100%.'],
  [
    { measures: [], results: [] },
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
  ...[Number.NaN, Number.POSITIVE_INFINITY, 0, 2.5].map(
    (baselinePeriods): [Partial<Scenario>, string] => [
      tickets({ baselinePeriods }),
      'Tickets closed: the number of periods behind the baseline must be a whole number of 1 or more, or blank.',
    ],
  ),
  [b({ minScore: 120.5 }), 'Plan B: the minimum score can’t be above the cap.'],
  [b({ minScore: 0.1 + 0.2 }), 'Plan B: the minimum score can have at most 4 decimals.'],
  [b({ minScore: Number.NaN }), 'Plan B: the minimum score must be a number.'],
  [b({ capPercent: 120.00001 }), 'Plan B: the cap can have at most 4 decimals.'],
  [b({ capPercent: Number.NaN }), 'Plan B: the cap must be a number.'],
  [b({ capPercent: -1 }), 'Plan B: the cap can’t be below 0%.'],
  [b({ minScore: -0.5 }), 'Plan B: the minimum score can’t be below 0.'],
  [a({ threshold: Number.NaN }), 'Plan A: the threshold must be a number.'],
  [a({ measureId: 'gone' }), 'Plan A: choose a measure for the threshold.'],
  [a({ payoutCents: -1 }), 'Plan A: the payout must be $0 or more, in whole cents.'],
  [paid(100.5), 'Last quarter, Tom Walsh: the actual payout must be $0 or more, in whole cents.'],
  [
    tom({ bonusOpportunityCents: -100 }),
    'Tom Walsh: the bonus opportunity must be $0 or more, in whole cents.',
  ],
  [
    { results: [{ performerId: 'tom', measureId: 'solved', value: Number.NaN }] },
    'Tom Walsh, Solved first time: the result must be a number.',
  ],
  [
    result('tom', 'solved'),
    'Tom Walsh, Solved first time: there is more than one result. Keep one.',
  ],
  [result('gone', 'solved'), 'There is a result for a person or a measure that isn’t in the team.'],
  [result('tom', 'gone'), 'There is a result for a person or a measure that isn’t in the team.'],
  [{ name: ' ' }, 'The team needs a name.'],
  [tickets({ name: '' }), 'Every measure needs a name.'],
  [tom({ name: ' ' }), 'Every person needs a name.'],
  [a({ name: '' }), 'Every plan needs a name.'],
  [
    tickets({ name: '', cap: 0 }),
    'Every measure needs a name.',
    'A measure: the cap must be 100 or more.',
  ],
  [
    tickets({ name: ' customer RATING ' }),
    'Two or more measures are named customer RATING. Give each a name of its own.',
    'Two or more measures are named Customer rating. Give each a name of its own.',
  ],
  [
    tom({ name: 'eva lind' }),
    'Two or more people are named eva lind. Give each a name of its own.',
    'Two or more people are named Eva Lind. Give each a name of its own.',
  ],
  [
    a({ name: 'plan b' }),
    'Two or more plans are named plan b. Give each a name of its own.',
    'Two or more plans are named Plan B. Give each a name of its own.',
  ],
  ...['name', 'Role', ' bonus_opportunity', 'actual_payout'].map(
    (name): [Partial<Scenario>, string] => [
      tickets({ name }),
      `A measure can’t be named ${name.trim()}, because a CSV file has a column of its own with that name.`,
    ],
  ),
  [
    {
      measures: [
        ...sampleScenario.measures,
        { ...sampleScenario.measures[0], name: 'Calls', weightTenths: 0 },
      ],
    },
    'Tickets closed: another measure has the same id.',
    'Calls: another measure has the same id.',
  ],
  [
    {
      performers: [...sampleScenario.performers, { ...sampleScenario.performers[0], name: 'Ada' }],
    },
    'Tom Walsh: another person has the same id.',
    'Ada: another person has the same id.',
  ],
  [
    { plans: [planA, planB, { ...planB, name: 'Plan C' }] },
    'Plan B: another plan has the same id.',
    'Plan C: another plan has the same id.',
  ],
  [{ comparePlanIds: ['plan-a', 'gone'] }, 'Choose two plans to compare.'],
  [{ comparePlanIds: ['gone', 'plan-b'] }, 'Choose two plans to compare.'],
  [{ comparePlanIds: ['plan-a', 'plan-a'] }, 'Choose two different plans to compare.'],
]

for (const [changes, ...expected] of refused) {
  test(`refused: ${expected.join(' ')}`, () => assert.deepEqual(messages(changes), expected))
}

test('names that look the same are the same', () => {
  const [first, second, ...rest] = sampleScenario.performers
  // An accent stored in another way, and a second space, which a page doesn't show.
  for (const [one, other] of [
    ['Ren\u00e9', 'Rene\u0301'],
    ['Ada Moss', 'Ada  Moss'],
  ]) {
    const performers = [{ ...first, name: one }, { ...second, name: other }, ...rest]
    assert.equal(messages({ performers }).length, 2, one)
  }
})

test('every problem says where to show it', () => {
  const at = (changes: Partial<Scenario>) =>
    validate({ ...sampleScenario, ...changes }).map(
      ({ measure, performer, plan, place, field }) => [
        measure?.id ?? performer?.id ?? plan?.id ?? place,
        field,
      ],
    )
  assert.deepEqual(at(tickets({ weightTenths: 300 })), [[undefined, 'weight']])
  assert.deepEqual(at(tickets({ weightTenths: -1 })), [['tickets', 'weight']])
  assert.deepEqual(at(tickets({ goal: 80 })), [['tickets', 'goal']])
  assert.deepEqual(at(a({ measureId: 'gone' })), [['plan-a', 'measure']])
  assert.deepEqual(at({ comparePlanIds: ['gone', 'plan-b'] }), [[0, 'comparedPlan']])
  // Both, because either may be the one just typed.
  assert.deepEqual(at(tom({ name: 'Eva Lind' })), [
    ['tom', 'name'],
    ['eva', 'name'],
  ])
  const [cell] = validate({ ...sampleScenario, ...result('tom', 'solved') })
  assert.deepEqual([cell.performer?.id, cell.measure?.id, cell.field], ['tom', 'solved', 'result'])
})
