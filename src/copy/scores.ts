import { higherIsBetter, type ScoredResult } from '../logic/score.ts'
import type { Measure } from '../types.ts'
import { compareCopy, figure, weight } from './compare.ts'
import type { Words } from './terms.ts'

/** Every word on the Scores screen, apart from the working (src/copy/working.ts). */
export const scoresCopy = {
  title: 'Scores',
  intro: [
    'Each result scores 0 at its ',
    ['baseline', 'baseline'],
    ' and 100 at its ',
    ['goal', 'goal'],
    '. The ',
    ['totalScore', 'total score'],
    ' adds up the scores, each times its ',
    ['weight', 'weight'],
    '.',
  ] satisfies Words,
  hint: 'Choose a heading to sort by it, or a name to see the sums.',
  /** When Compare's sliders aren't where the weights are that this screen uses. */
  moved: (sample: boolean) =>
    sample
      ? 'The sliders on Compare are moved. These scores use the weights the sample starts with.'
      : 'The sliders on Compare are moved but not applied. These scores use the team’s saved weights.',

  table: 'Results, scores and totals',
  weight: (units: number) => `Weight ${weight(units)}`,
  baseline: ({ baseline }: Measure) => `Baseline ${figure(baseline)}`,
  goal: ({ goal }: Measure) => `Goal ${figure(goal)}`,
  person: compareCopy.person,
  result: 'Result',
  score: 'Score',
  total: compareCopy.total,
  /** Only a screen reader reads it, after "Result" or "Score". */
  of: ({ name }: Measure) => ` on ${name}`,

  /** Why a score isn't what the result alone would give. */
  limit: ({ measure, belowBaseline, capped }: ScoredResult) => {
    if (capped) return 'at the cap'
    if (!belowBaseline) return null
    return `${higherIsBetter(measure) ? 'below' : 'above'} the baseline`
  },

  byName: 'name',
  byTotal: 'total score',
  /** The order the people are in. Said each time it changes. */
  sorted: (by: string, words: boolean, descending: boolean) => {
    const order = words
      ? ['A to Z', 'Z to A'][Number(descending)]
      : `${descending ? 'highest' : 'lowest'} first`
    return `Sorted by ${by}, ${order}.`
  },
}
