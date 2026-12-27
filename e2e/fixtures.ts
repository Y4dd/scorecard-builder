import { sampleScenario } from '../src/data/sampleScenario.ts'
import type { ActualPlan, Measure, Scenario, ScorecardPlan } from '../src/types.ts'

type Row = [name: string, ...results: (number | null)[]]

/**
 * A scenario with these people, each with results in the order of the measures (null leaves one out)
 * and a $500 bonus opportunity. Everything else is the sample's unless changed.
 */
export function buildScenario(people: Row[], changes: Partial<Scenario> = {}): Scenario {
  const { measures } = { ...sampleScenario, ...changes }
  return {
    ...sampleScenario,
    performers: people.map(([name], i) => ({
      id: `person-${i + 1}`,
      name,
      role: 'Support agent',
      bonusOpportunityCents: 50_000,
    })),
    results: people.flatMap(([, ...results], i) =>
      results.flatMap((value, m) =>
        value === null
          ? []
          : [{ performerId: `person-${i + 1}`, measureId: measures[m].id, value }],
      ),
    ),
    ...changes,
  }
}

const measure = (id: string, name: string, baseline: number, goal: number): Measure => ({
  ...sampleScenario.measures[0],
  id,
  name,
  baseline,
  goal,
  countsVolume: false,
})

/** Five measures unlike the sample's: large, long-named, below zero, and two where lower is better. */
export const fiveMeasures: Measure[] = [
  { ...measure('revenue', 'Revenue from renewals', 100_000, 250_000), weightTenths: 300 },
  { ...measure('wait', 'Minutes until the first answer', 60, 20), weightTenths: 250 },
  { ...measure('promoters', 'Net promoter score', -10, 40), weightTenths: 200 },
  { ...measure('mistakes', 'Mistakes found in the weekly check', 12, 2), weightTenths: 150 },
  { ...measure('rating', 'Rating', 4, 4.6), weightTenths: 100 },
]

export const newScorecard: ScorecardPlan = {
  id: 'scorecard',
  name: 'New scorecard',
  type: 'scorecard',
  minScore: null,
  capPercent: 120,
}

const NAMES = [
  'Christopher Johnson-Whitfield',
  'Maria Fernandez de la Cruz',
  'Bo Li',
  'Ana Souza',
  'Mohammed Al-Rashid',
  'Ingrid Nørgaard',
  'Tom Walsh',
  'Priyanka Venkataraman',
  'Sam Okafor',
  'Eva Lind',
]

/** A team of any size on `fiveMeasures`: what they were paid, against a scorecard without a minimum. */
export function largeTeam(size: number): Scenario {
  const people = Array.from({ length: size }, (_, i): Row => {
    const name = NAMES[i % NAMES.length]
    return [
      i < NAMES.length ? name : `${name} ${i + 1}`,
      90_000 + ((i * 47_300) % 190_000),
      15 + ((i * 13) % 50),
      -15 + ((i * 17) % 60),
      (i * 5) % 14,
      Number((3.9 + ((i * 3) % 9) / 10).toFixed(1)),
    ]
  })
  const team = buildScenario(people, {
    name: 'Renewals, north region',
    period: 'July to September',
    measures: fiveMeasures,
  })
  const performers = team.performers.map((one, i) => ({
    ...one,
    bonusOpportunityCents: 150_000 + (i % 3) * 25_000,
  }))
  const payoutsCents = Object.fromEntries(
    performers.map(({ id }, i) => [id, 60_000 + ((i * 37_550) % 140_000)]),
  )
  const paid: ActualPlan = { id: 'paid', name: 'Paid last time', type: 'actual', payoutsCents }
  return { ...team, performers, plans: [paid, newScorecard], comparePlanIds: ['paid', 'scorecard'] }
}

/**
 * `size` people compared, with everything the printed page can have apart from the what-if line: one more
 * person who is left out, a plan that pays for volume alone, a reason under almost everyone, and Tom Walsh,
 * who is still the sample's, as is his bonus opportunity.
 */
export function fullTeam(size: number): Scenario {
  const text = JSON.stringify(largeTeam(size + 1)).replaceAll('"person-7"', '"tom"')
  const team: Scenario = JSON.parse(text)
  return {
    ...team,
    measures: team.measures.map((one) => ({ ...one, countsVolume: one.id === 'revenue' })),
    performers: team.performers.map((one) =>
      one.id === 'tom' ? { ...one, bonusOpportunityCents: 50_000 } : one,
    ),
    results: team.results.filter(
      ({ performerId, measureId }) => performerId !== 'person-2' || measureId !== 'rating',
    ),
    plans: [
      {
        id: 'old',
        name: 'Bonus on renewals',
        type: 'threshold',
        measureId: 'revenue',
        threshold: 105_000,
        payoutCents: 150_000,
      },
      { ...newScorecard, minScore: 50 },
    ],
    comparePlanIds: ['old', newScorecard.id],
  }
}

/** As full, with three of the measures and all but one person still the sample's: the longest that the line
 * about it gets on paper. */
export function mostlySample(): Scenario {
  const full = fullTeam(10)
  const { measures, performers } = sampleScenario
  let text = JSON.stringify(full).replaceAll('"tom"', '"person-7"')
  const rename = (from: string, to: string) => {
    text = text.replaceAll(JSON.stringify(from), JSON.stringify(to))
  }
  for (const [i, { id }] of measures.entries()) rename(full.measures[i + 2].id, id)
  for (const [i, { id }] of performers.entries()) rename(`person-${i + 1}`, id)
  const team: Scenario = JSON.parse(text)
  return {
    ...team,
    measures: team.measures.map((one, i) =>
      i < 2 ? one : { ...measures[i - 2], weightTenths: one.weightTenths, countsVolume: false },
    ),
    performers: team.performers.map((one, i) => performers[i] ?? one),
  }
}

/** The sample team as a file, with what Plan A paid as the optional actual payout. */
export const goodCsv = `name,role,bonus_opportunity,actual_payout,Tickets closed,Solved first time,Customer rating
Tom Walsh,Support agent,500,500,130,62,4.1
Priya Nair,Support agent,500,0,100,82,4.7
Mei Tan,Support agent,500,500,115,75,4.4
Sam Okafor,Support agent,500,0,95,70,4.3
Jordan Blake,Support agent,500,500,122,58,3.9
Luis Ortega,Support agent,500,0,108,79,4.5
Eva Lind,Support agent,500,0,85,85,4.8
Dana Reyes,Support agent,500,500,118,66,4.2
Alex Kim,Support agent,500,0,90,61,4
Noor Hassan,Support agent,500,500,112,81,4.6`

const everyLine = (change: (line: string, i: number) => string) =>
  goodCsv.split('\n').map(change).join('\n')

/**
 * One file per rejection rule: the good file with that one fault. `row` and `column` are what the
 * message must name. Rows count as in a spreadsheet, so the header is row 1.
 */
export const badCsvs = [
  {
    rule: 'a column matches no measure',
    row: 1,
    column: 'Calls taken',
    csv: everyLine((line, i) => `${line},${i === 0 ? 'Calls taken' : 40}`),
  },
  {
    rule: 'a measure has no column',
    row: 1,
    column: 'Customer rating',
    csv: everyLine((line) => line.slice(0, line.lastIndexOf(','))),
  },
  {
    rule: 'a value is not a number',
    row: 3,
    column: 'Solved first time',
    csv: goodCsv.replace('100,82,4.7', '100,n/a,4.7'),
  },
  {
    rule: 'the bonus opportunity is negative',
    row: 4,
    column: 'bonus_opportunity',
    csv: goodCsv.replace('500,500,115', '-500,500,115'),
  },
  {
    rule: 'a name is empty',
    row: 5,
    column: 'name',
    csv: goodCsv.replace('Sam Okafor', ''),
  },
  {
    rule: 'a name repeats',
    row: 6,
    column: 'name',
    csv: goodCsv.replace('Jordan Blake', 'Tom Walsh'),
  },
]
