import { sampleScenario } from '../src/data/sampleScenario.ts'
import type { Scenario } from '../src/types.ts'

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
