import { movePoint, readTyped } from '../logic/typed.ts'
import type { Problem } from '../logic/validate.ts'
import { figure, shortMoney } from './compare.ts'
import { problemText } from './validate.ts'

/**
 * The kinds of number a field can hold: how what is typed is read, and how a number is written. What is
 * written reads back as the same number, also one that can't be used, such as 16.67 for a weight.
 */
export const numberKinds = {
  /** With a % sign or without, because the measure's unit may not be typed yet. */
  number: { read: (text: string) => readTyped(text, 0, true), write: figure },
  /** In tenths of a percent. */
  weight: {
    read: (text: string) => readTyped(text, 1, true),
    write: (tenths: number) => `${figure(movePoint(tenths, 1))}%`,
  },
  /** In cents. */
  money: {
    read: (text: string) => {
      const cents = readTyped(text, 2)
      // "$1.500" can be fifteen hundred dollars. An import refuses it too (src/store/csv.ts).
      return /\.\d{3,}$/.test(text.trim()) && Number.isInteger(cents) ? Number.NaN : cents
    },
    // An amount with half a cent must not look like a rounded one.
    write: (cents: number) =>
      Number.isInteger(cents) ? shortMoney(cents) : figure(movePoint(cents, 2)),
  },
}

/** Said right under the field, which names itself, so without the measure, the person or the plan. */
const short: Partial<Record<Problem['code'], string>> = {
  noName: 'Type a name.',
  nameTwice: 'This name is used more than once.',
  csvName: 'A CSV file has its own column with this name. Choose another.',
  weight: 'Type 0 to 100, with 1 decimal at most.',
  goalIsBaseline: 'This can’t be the same as the baseline.',
  measureCap: 'Type 100 or more.',
  periods: 'Type a whole number of 1 or more, or leave it blank.',
  planCap: 'Type 0 or more.',
  minimumBelowZero: 'Type 0 or more.',
  minimumAboveCap: 'This can’t be above the cap.',
  decimals: 'Use 4 decimals at most.',
  notANumber: 'Type a number.',
  money: 'Type $0 or more, with 2 decimals at most.',
  noMeasure: 'Choose a measure.',
  noPlan: 'Choose a plan.',
  samePlan: 'Choose a different plan.',
}

/** What is wrong with one field, if anything: `fieldError(problems, 'goal', { measure })`. */
export function fieldError(
  problems: readonly Problem[],
  field: Problem['field'],
  of: Pick<Problem, 'measure' | 'performer' | 'plan' | 'place'> = {},
): string | undefined {
  const problem = problems.find(
    (one) =>
      one.field === field &&
      one.measure?.id === of.measure?.id &&
      one.performer?.id === of.performer?.id &&
      one.plan?.id === of.plan?.id &&
      one.place === of.place,
  )
  return problem && (short[problem.code] ?? problemText(problem))
}
