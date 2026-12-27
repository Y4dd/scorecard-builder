import type { QuestionWords } from '../components/Question.tsx'
import {
  FEWEST_MEASURES,
  hasSmallWeight,
  MOST_MEASURES,
  SMALL_WEIGHT,
  type spread,
} from '../logic/measures.ts'
import { higherIsBetter } from '../logic/score.ts'
import { FULL_WEIGHT } from '../logic/weights.ts'
import type { Measure, ThresholdPlan } from '../types.ts'
import { figure, weight } from './compare.ts'
import type { Words } from './terms.ts'

const named = ({ name }: Measure) => name.trim() || 'this measure'

/** Every word on the Measures screen, apart from what is wrong with a field (src/copy/fields.ts). */
export const measuresCopy = {
  title: 'Measures',
  /** One paragraph, so that the first measure is in sight. What more there is to know opens from its terms.
   * The weight isn't one: its explanation says how the sliders move together, and these fields don't. */
  intro: [
    'Each result gets a score: 0 at the ',
    ['baseline', 'baseline'],
    ', 100 at the ',
    ['goal', 'goal'],
    ', and on in a straight line up to the ',
    ['cap', 'cap'],
    '. The weight is how much it counts toward the total. Tick “Counts volume” for measures of how much gets done, not how well.',
  ] satisfies Words,
  /** Under the measures, before a link to the sources. */
  choice: 'This scoring is the tool’s own choice, not science.',
  name: 'Name',
  unit: 'Unit',
  baseline: 'Baseline',
  goal: 'Goal',
  weight: 'Weight',
  cap: 'Cap',
  countsVolume: 'Counts volume',
  source: 'Where the baseline came from',
  periods: 'Periods it rests on',
  /** Which way is better, and what decides that, from two different figures. */
  direction: (measure: Measure) => {
    const [way, side] = higherIsBetter(measure) ? ['Higher', 'above'] : ['Lower', 'below']
    return `${way} is better, because the goal is ${side} the baseline: ${figure(measure.baseline)} scores 0 and ${figure(measure.goal)} scores 100.`
  },
  noResults: 'Nobody has a result yet.',
  toPeople: 'Enter the results',
  /** What the team reached, to judge the baseline and the goal by. */
  spread: (
    { count, lowest, middle, highest, short, theirs }: NonNullable<ReturnType<typeof spread>>,
    measure: Measure,
    people: number,
  ) => {
    const of = count < people ? `${count} of ${people}` : count
    const still = theirs ? ', still the sample’s' : ''
    const reached = `Results of ${of} ${people === 1 ? 'person' : 'people'}${still}: lowest ${figure(lowest)}, middle ${figure(middle)}, highest ${figure(highest)}.`
    if (short === null) return reached
    const side = higherIsBetter(measure) ? 'below' : 'above'
    if (short === 0) return `${reached} Of those, none is ${side} the baseline.`
    const [is, scores] = short === 1 ? ['is', 'scores'] : ['are', 'score']
    return `${reached} Of those, ${short} ${is} ${side} the baseline and ${scores} 0.`
  },

  total: 'The weights total',
  /** How far the total is from 100%. Nothing when it is right. */
  off: (units: number) => {
    if (units === FULL_WEIGHT) return ''
    const by = weight(Math.abs(units - FULL_WEIGHT))
    return units < FULL_WEIGHT ? `${by} is missing.` : `That is ${by} too much.`
  },
  noTotal: 'The weights can’t be added up yet.',

  /** What breaks this tool's own conventions. It stops nothing. */
  notes: (measures: readonly Measure[]) => {
    const { length } = measures
    const small = measures
      .filter(hasSmallWeight)
      .map(
        (measure) =>
          `${measure.name.trim() || 'A measure without a name'} has ${weight(measure.weightTenths)}`,
      )
    const own = 'That is its own convention, not science.'
    return [
      (length < FEWEST_MEASURES || length > MOST_MEASURES) &&
        `This tool suggests ${FEWEST_MEASURES} to ${MOST_MEASURES} measures. ${own} This team has ${length}.`,
      small.length > 0 &&
        `This tool suggests a weight of ${weight(SMALL_WEIGHT)} or more, or 0%. ${own} ${small.join(', ')}.`,
    ].filter((note) => note !== false)
  },
  checklistHint: 'To think about, not to fill in. Nothing here is saved.',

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
