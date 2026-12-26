import type { biggestChange } from '../logic/compare.ts'
import type { Measure } from '../types.ts'
import { change, money, weight } from './compare.ts'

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
  changed: (people: Biggest) => {
    const [{ performer, from, to }] = people
    if (people.length === 1) return `${performer.name}: ${change(from)} to ${change(to)}`
    // Those level can start from different amounts, and one can go up as another goes down.
    const by = to - from
    return people.every((one) => one.to - one.from === by)
      ? `${people.length} people, ${change(by)} each`
      : `${people.length} people, ${money(Math.abs(by))} each, up or down`
  },
  reset: 'Reset',
  // Only read out by a screen reader, once per move.
  moved: (
    measures: readonly Measure[],
    weights: readonly number[],
    index: number,
    biggest: Biggest,
  ): string =>
    `${measures[index].name} ${weight(weights[index])}. The others are now: ${listed(measures, weights, index)}.${
      biggest.length > 0 ? ` ${weightsCopy.biggest} ${weightsCopy.changed(biggest)}.` : ''
    }`,
  wasReset: (measures: readonly Measure[], weights: readonly number[]) =>
    `Weights reset: ${listed(measures, weights)}.`,
}
