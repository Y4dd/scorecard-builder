import type { Performer, Scenario } from '../types.ts'
import { type PersonScore, scorePerson } from './score.ts'

export type ScoreRow = PersonScore & { performer: Performer }

/** Everyone's scores and totals, in the order they were entered. Weights are in the order of the measures. */
export const scoreRows = (
  { performers, measures, results }: Scenario,
  weights: readonly number[],
): ScoreRow[] =>
  performers.map((performer) => ({
    performer,
    ...scorePerson(measures, results, performer.id, weights),
  }))

// By number too, so "Person 2" comes before "Person 10".
const words = new Intl.Collator('en-US', { numeric: true })

/**
 * People in the order of one column. Whoever has the same there keeps the order they were entered in,
 * both ways, and the Incomplete come last, both ways.
 */
export function sortRows(
  rows: readonly ScoreRow[],
  keyOf: (row: ScoreRow) => string | number,
  descending: boolean,
): ScoreRow[] {
  const compare = (a: ScoreRow, b: ScoreRow) => {
    const [one, two] = [keyOf(a), keyOf(b)]
    if (typeof one === 'number' && typeof two === 'number') return one - two
    return words.compare(String(one), String(two))
  }
  return [
    ...rows
      .filter(({ total }) => total !== null)
      .sort((a, b) => (descending ? compare(b, a) : compare(a, b))),
    ...rows.filter(({ total }) => total === null),
  ]
}
