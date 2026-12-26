// How weights are held, and what moving one does to the others. The findings behind it:
// docs/decisions/phase-0.md, P0-T1.

/** Weights are held as whole tenths of a percent: 27.5 is 275. */
export const WEIGHT_UNITS = 10

/** What a full set of weights adds up to: 100%. */
export const FULL_WEIGHT = 100 * WEIGHT_UNITS

/** The weights in use, and how the last slider got them there. A starting set is just `{ weights }`. */
export interface Weighting {
  weights: readonly number[]
  last?: { index: number; before: Weighting }
}

/**
 * The whole percent a slider goes to when it is moved from one number of units to another. The weight it
 * starts from can be on a tenth, because moving another slider put it there. A move of one unit that
 * isn't a drag is a press of an arrow key, and goes to the next whole percent.
 */
export function wholePercent(from: number, to: number, dragged: boolean): number {
  if (!dragged && to === from + 1) return (Math.floor(from / WEIGHT_UNITS) + 1) * WEIGHT_UNITS
  if (!dragged && to === from - 1) return (Math.ceil(from / WEIGHT_UNITS) - 1) * WEIGHT_UNITS
  return Math.round(to / WEIGHT_UNITS) * WEIGHT_UNITS
}

/**
 * Moves one weight and rescales the others in proportion.
 * It works from the weights before this slider was first touched, not from the current ones, so
 * moving away and back, even through 100, returns exactly what was there.
 */
export function moveWeight(current: Weighting, index: number, units: number): Weighting {
  if (!Number.isInteger(units) || units < 0 || units > FULL_WEIGHT) {
    throw new RangeError(`A weight must be a whole number of units from 0 to ${FULL_WEIGHT}`)
  }
  if (current.weights.length === 1) return current // a single measure always has all the weight
  const before = current.last?.index === index ? current.last.before : current
  if (units === before.weights[index]) return before
  return { weights: rescale(before.weights, index, units), last: { index, before } }
}

/**
 * Hands out what is left one unit at a time, each to the weight furthest below its share (the
 * Sainte-Laguë method). Sharing out only the leftovers is shorter to explain, but then a weight can
 * rise by a tenth while the others fall. Ties go to the measure listed first.
 */
function rescale(from: readonly number[], index: number, units: number): number[] {
  const othersAreZero = from.every((weight, i) => i === index || weight === 0)
  const shares = from.map((weight, i) => (i === index ? 0 : othersAreZero ? 1 : weight))
  const weights = from.map(() => 0)
  for (let left = FULL_WEIGHT - units; left > 0; left--) {
    let next = 0
    for (let i = 1; i < shares.length; i++) {
      if (shares[i] * (2 * weights[next] + 1) > shares[next] * (2 * weights[i] + 1)) next = i
    }
    weights[next]++
  }
  weights[index] = units
  return weights
}
