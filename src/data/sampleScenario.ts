import type { Scenario } from '../types.ts'

// Every name and figure is invented. The table is in docs/decisions/kickoff.md.
const people: [id: string, name: string, tickets: number, solved: number, rating: number][] = [
  ['tom', 'Tom Walsh', 130, 62, 4.1],
  ['priya', 'Priya Nair', 100, 82, 4.7],
  ['mei', 'Mei Tan', 115, 75, 4.4],
  ['sam', 'Sam Okafor', 95, 70, 4.3],
  ['jordan', 'Jordan Blake', 122, 58, 3.9],
  ['luis', 'Luis Ortega', 108, 79, 4.5],
  ['eva', 'Eva Lind', 85, 85, 4.8],
  ['dana', 'Dana Reyes', 118, 66, 4.2],
  ['alex', 'Alex Kim', 90, 61, 4.0],
  ['noor', 'Noor Hassan', 112, 81, 4.6],
]

const measure = { cap: 120, baselineSource: 'Invented for the sample', baselinePeriods: null }

export const sampleScenario: Scenario = {
  schemaVersion: 1,
  name: 'Sample support team',
  period: '2026-Q3',
  measures: [
    {
      ...measure,
      id: 'tickets',
      name: 'Tickets closed',
      unit: 'tickets',
      baseline: 80,
      goal: 120,
      weightTenths: 400,
      countsVolume: true,
    },
    {
      ...measure,
      id: 'solved',
      name: 'Solved first time',
      unit: '%',
      baseline: 60,
      goal: 80,
      weightTenths: 300,
      countsVolume: false,
    },
    {
      ...measure,
      id: 'rating',
      name: 'Customer rating',
      unit: 'rating',
      baseline: 4,
      goal: 4.6,
      weightTenths: 300,
      countsVolume: false,
    },
  ],
  performers: people.map(([id, name]) => ({
    id,
    name,
    role: 'Support agent',
    bonusOpportunityCents: 50_000,
  })),
  results: people.flatMap(([performerId, , tickets, solved, rating]) => [
    { performerId, measureId: 'tickets', value: tickets },
    { performerId, measureId: 'solved', value: solved },
    { performerId, measureId: 'rating', value: rating },
  ]),
  plans: [
    {
      id: 'plan-a',
      name: 'Plan A',
      type: 'threshold',
      measureId: 'tickets',
      threshold: 110,
      payoutCents: 50_000,
    },
    { id: 'plan-b', name: 'Plan B', type: 'scorecard', minScore: 50, capPercent: 120 },
  ],
  comparePlanIds: ['plan-a', 'plan-b'],
  updatedAt: '2026-12-26T00:00:00.000Z',
}

/** The sample as somebody's own team: an example to fill in, which nobody calls invented any more. */
export const copyOfSample = (name: string): Scenario => ({
  ...sampleScenario,
  name,
  period: '',
  measures: sampleScenario.measures.map((measure) => ({ ...measure, baselineSource: '' })),
  // Nobody noticed that the sample's minimum paid their own people nothing.
  plans: sampleScenario.plans.map((plan) =>
    plan.type === 'scorecard' ? { ...plan, minScore: null } : plan,
  ),
  updatedAt: new Date().toISOString(),
})
