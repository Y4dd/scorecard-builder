import type { QuestionWords } from '../components/Question.tsx'
import type { Measure, ThresholdPlan } from '../types.ts'

const named = ({ name }: Measure) => name.trim() || 'this measure'

/** Every word on the Measures screen, apart from what is wrong with a field (src/copy/fields.ts). */
export const measuresCopy = {
  title: 'Measures',
  intro: [
    'Each result gets a score: 0 at the baseline, 100 at the goal, and on in a straight line up to the cap. The weight is how much that score counts toward the total.',
    '“Counts volume” is for a measure of how much gets done, not how well.',
  ],
  name: 'Name',
  unit: 'Unit',
  baseline: 'Baseline',
  goal: 'Goal',
  weight: 'Weight',
  cap: 'Cap',
  countsVolume: 'Counts volume',
  source: 'Where the baseline came from',
  periods: 'Periods it rests on',
  /** For a screen reader, until it has a name. */
  unnamed: 'New measure',
  add: 'Add a measure',
  remove: 'Remove',
  /** Only a screen reader reads it, after "Remove". */
  removeWhich: (measure: Measure) => ` ${named(measure)}`,

  askRemove: (measure: Measure, results: number): QuestionWords => ({
    title: `Remove ${named(measure)}?`,
    text:
      results === 0
        ? 'It has no results yet.'
        : `${results === 1 ? '1 result goes' : `${results} results go`} with it and can’t be brought back.`,
    yes: 'Remove it',
    no: 'Keep it',
  }),
  /** When a plan would have nothing left to pay on. The answer "yes" leads to the plans. */
  inUse: (measure: Measure, plans: readonly ThresholdPlan[]): QuestionWords => {
    const names = plans.map(({ name }) => name.trim() || 'a plan').join(' and ')
    return {
      title: `${measure.name.trim() || 'This measure'} is still in use`,
      text: `It can’t be removed while ${names} ${plans.length === 1 ? 'pays' : 'pay'} on it. First choose another measure for ${names} on the Plans screen.`,
      yes: 'Go to Plans',
      no: 'Keep it',
    }
  },
}
