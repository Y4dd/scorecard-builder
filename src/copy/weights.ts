import type { Measure } from '../types.ts'
import { weight } from './compare.ts'

const listed = (measures: readonly Measure[], weights: readonly number[], except?: number) =>
  measures
    .map(({ name }, i) => `${name} ${weight(weights[i])}`)
    .filter((_, i) => i !== except)
    .join(', ')

/** The weight sliders. */
export const weightsCopy = {
  heading: 'Weights',
  hint: 'Move one and the others adjust.',
  reset: 'Reset',
  // Only read out by a screen reader, once per move.
  moved: (measures: readonly Measure[], weights: readonly number[], index: number) =>
    `${measures[index].name} ${weight(weights[index])}. The others are now: ${listed(measures, weights, index)}.`,
  wasReset: (measures: readonly Measure[], weights: readonly number[]) =>
    `Weights reset: ${listed(measures, weights)}.`,
}
