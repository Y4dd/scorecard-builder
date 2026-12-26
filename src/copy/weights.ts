import type { biggestChange } from '../logic/compare.ts'
import type { Measure } from '../types.ts'
import { change, money, type NamedLine, weight } from './compare.ts'

type Biggest = ReturnType<typeof biggestChange>

const listed = (measures: readonly Measure[], weights: readonly number[], except?: number) =>
  measures
    .map(({ name }, i) => `${name} ${weight(weights[i])}`)
    .filter((_, i) => i !== except)
    .join(', ')

/** The weight sliders. */
export const weightsCopy = {
  heading: 'Weights',
  // Two lines each, before a move and after one, so the sliders under them stay where they are.
  hint: 'Move a weight and the others adjust.',
  place: 'The biggest change shows here.',
  biggest: 'Biggest change from the start:',
  changed: (people: Biggest): NamedLine => {
    const [{ performer, from, to }] = people
    if (people.length === 1) return ['', performer.name, `: ${change(from)} to ${change(to)}`]
    // Those level can start from different amounts, and one can go up as another goes down.
    const by = to - from
    const each = people.every((one) => one.to - one.from === by)
      ? `, ${change(by)} each`
      : `, ${money(Math.abs(by))} each, up or down`
    return ['', `${people.length} people`, each]
  },
  reset: 'Reset',
  // In place of both lines and the slider.
  only: 'The one measure has all the weight.',
  apply: 'Apply these weights',
  applied: 'These are your team’s weights.',
  notApplied: 'Not applied. Your team keeps its own weights.',
  /** While the other screens hold a change that can't be saved, which applying would drop. */
  cantApply:
    'You can apply weights once your team is saved. The line at the top says what is missing.',
  // Only read out by a screen reader, once per move.
  moved: (
    measures: readonly Measure[],
    weights: readonly number[],
    index: number,
    biggest: Biggest,
  ): string =>
    `${measures[index].name} ${weight(weights[index])}. The others are now: ${listed(measures, weights, index)}.${
      biggest.length > 0 ? ` ${weightsCopy.biggest} ${weightsCopy.changed(biggest).join('')}.` : ''
    }`,
  wasReset: (measures: readonly Measure[], weights: readonly number[]) =>
    `Weights reset: ${listed(measures, weights)}.`,
}
