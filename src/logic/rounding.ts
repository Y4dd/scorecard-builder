import { FULL_WEIGHT } from './weights.ts'

// Every place a score or a payout is rounded. The findings behind it: docs/decisions/phase-0.md, P0-T1.
// BigInt inside, because ordinary floating-point maths misses ties such as 0.3 / 12.8.

/** Scores and totals are held as whole ten-thousandths of a point: 16.6667 is 166667. */
export const SCORE_UNITS = 10_000

/** Turns numbers into the exact decimals a person sees for them, as whole numbers on one shared scale. */
function exactly(...values: number[]): bigint[] {
  const parts = values.map((value) => {
    const [digits, exponent] = value.toExponential().split('e')
    const [whole, fraction = ''] = digits.split('.')
    return { digits: BigInt(whole + fraction), exponent: Number(exponent) - fraction.length }
  })
  const lowest = Math.min(...parts.map((part) => part.exponent))
  return parts.map((part) => part.digits * 10n ** BigInt(part.exponent - lowest))
}

/** Rounds a fraction to a whole number. Halves round away from zero, as people and spreadsheets do. */
function divide(top: bigint, bottom: bigint): number {
  const sign = top < 0n === bottom < 0n ? 1n : -1n
  const [n, d] = [top < 0n ? -top : top, bottom < 0n ? -bottom : bottom]
  // shortcut: exact up to 2^53 units (90 trillion dollars), return BigInt if that is ever too small
  return Number((sign * (2n * n + d)) / (2n * d))
}

/** A score a person typed, such as a cap or a minimum, in score units. */
export function toScoreUnits(points: number): number {
  const [exact, one] = exactly(points, 1)
  return divide(exact * BigInt(SCORE_UNITS), one)
}

/** How far apart two typed figures are, as on paper: 4.6 and 4.5 are 0.1 apart, not 0.09999999999999964. */
export function distance(a: number, b: number): number {
  const [x, y, one] = exactly(a, b, 1)
  return Number(x > y ? x - y : y - x) / Number(one)
}

/** The middle of two typed figures, as on paper: of 1.1 and 2.2 it is 1.65, not 1.6500000000000001. */
export function halfway(a: number, b: number): number {
  const [x, y, one] = exactly(a, b, 1)
  return Number(x + y) / Number(2n * one)
}

/** Where a result falls between baseline (0) and goal (100), before the floor of 0 and the cap. In score units. */
export function rawScore(result: number, baseline: number, goal: number): number {
  const [r, b, g] = exactly(result, baseline, goal)
  return divide((r - b) * 100n * BigInt(SCORE_UNITS), g - b)
}

/** The weighted total, in score units. Scores are in score units and weights in weight units, in the same order. */
export function totalScore(scores: readonly number[], weights: readonly number[]): number {
  const sum = scores.reduce((total, score, i) => total + BigInt(score) * BigInt(weights[i]), 0n)
  return divide(sum, BigInt(FULL_WEIGHT))
}

/** The bonus opportunity times a score, as a percentage, in whole cents. */
export function payoutCents(bonusOpportunityCents: number, score: number): number {
  return divide(BigInt(bonusOpportunityCents) * BigInt(score), 100n * BigInt(SCORE_UNITS))
}
