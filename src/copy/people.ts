import type { QuestionWords } from '../components/Question.tsx'
import type { countOf, remarksOn } from '../logic/people.ts'
import { higherIsBetter } from '../logic/score.ts'
import type { Performer } from '../types.ts'
import { figure, list, sentence } from './compare.ts'
import { measuresCopy } from './measures.ts'

const nameOf = ({ name }: { name: string }, unnamed: string) => name.trim() || unnamed

/** What people have, as "30 results and 1 actual payout", or nothing when they have none. */
export const resultsAndPayouts = ({ results, payouts }: ReturnType<typeof countOf>) =>
  list.format([
    ...(results > 0 ? [results === 1 ? '1 result' : `${results} results`] : []),
    ...(payouts > 0 ? [payouts === 1 ? '1 actual payout' : `${payouts} actual payouts`] : []),
  ])

const plain = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 21, useGrouping: false })
/** Not "5,875": that is what somebody wrote for 5.875, so it wouldn't show how the number was read. */
export const ungrouped = (value: number) => plain.format(value).replace('-', '−')

const rightNumber = 'Is it the right number, in the right column?'

/** Every word on the People screen, apart from what is wrong with a field (src/copy/fields.ts). */
export const peopleCopy = {
  title: 'People',
  intro: [
    'One row for each person. Tab goes to the right, Enter goes down.',
    'If somebody has no result for a measure, leave it blank. That person is then Incomplete, and left out of both plans.',
  ],
  period: 'Period the results are from',
  table: 'People and their results',
  name: 'Name',
  role: 'Role',
  bonus: 'Bonus opportunity',
  /** Under the name of a plan whose amounts are typed in. */
  paid: 'actual payout',
  measure: (measure: { name: string }) => nameOf(measure, measuresCopy.unnamed),
  plan: (plan: { name: string }) => nameOf(plan, 'New plan'),

  /** What a screen reader calls a field: whose it is, then its column. */
  field: (performer: Performer, place: number, column: string) =>
    `${nameOf(performer, `Person ${place}`)}, ${column}`,
  /** Of the field with the name itself, which changes as it is typed. */
  nameField: (place: number) => `Person ${place}, name`,
  /** For an amount that is blank or can't be read. */
  noAmount: 'Type an amount, such as 1250.00.',

  add: 'Add a person',
  remove: 'Remove',
  /** Only a screen reader reads it, after "Remove". */
  removeWhom: (performer: Performer, place: number) => ` ${nameOf(performer, `Person ${place}`)}`,
  removeAll: 'Remove everyone',

  askRemove: (leaving: readonly Performer[], count: ReturnType<typeof countOf>): QuestionWords => {
    const one = leaving.length === 1
    const figures = resultsAndPayouts(count)
    const go = count.results + count.payouts === 1 ? 'goes' : 'go'
    return {
      title: one
        ? `Remove ${nameOf(leaving[0], 'this person')}?`
        : `Remove all ${leaving.length} people?`,
      text:
        figures !== ''
          ? `${figures} ${go} with ${one ? 'this person' : 'them'} and can’t be brought back.`
          : `No results are entered for ${one ? 'this person' : 'them'} yet.`,
      yes: one ? 'Remove this person' : 'Remove everyone',
      no: one ? 'Keep this person' : 'Keep everyone',
    }
  },

  incomplete: (missing: readonly { name: string }[]) =>
    sentence(
      `Incomplete, so left out of both plans: no result for ${list.format(missing.map(peopleCopy.measure))}`,
    ),

  /** What stands under a row: sentences, and the measures or plans that each is about, by id. */
  remarks: ({ missing, short, far, unpaid }: ReturnType<typeof remarksOn>) => [
    ...(missing.length > 0
      ? [
          {
            about: missing.map(({ id }) => id),
            text: peopleCopy.incomplete(missing),
          },
        ]
      : []),
    ...short.map(({ measure, value, far }) => {
      const side = higherIsBetter(measure) ? 'below' : 'above'
      const write = far ? ungrouped : figure
      return {
        about: [measure.id],
        text: `${peopleCopy.measure(measure)}: ${write(value)} is ${far ? 'far ' : ''}${side} the baseline of ${write(measure.baseline)}, so it scores 0.${far ? ` ${rightNumber}` : ''}`,
      }
    }),
    ...far.map(({ measure, value }) => ({
      about: [measure.id],
      text: `${peopleCopy.measure(measure)}: ${ungrouped(value)} is far past the goal of ${ungrouped(measure.goal)}. ${rightNumber}`,
    })),
    ...unpaid.map((plan) => ({
      about: [plan.id],
      text: `No amount for ${peopleCopy.plan(plan)}, so left out when that plan is compared.`,
    })),
  ],
}
