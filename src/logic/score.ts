import type { Measure, Result } from '../types.ts'
import { rawScore, toScoreUnits, totalScore } from './rounding.ts'

/** The direction isn't stored: a goal above the baseline means higher is better. */
export const higherIsBetter = ({ baseline, goal }: Measure) => goal > baseline

/** Whether a result falls short of the baseline, on whichever side that is. Then it scores 0. */
// From the result itself: a hair below the baseline rounds to a raw score of 0.
export const isBelowBaseline = (value: number, measure: Measure) =>
  higherIsBetter(measure) ? value < measure.baseline : value > measure.baseline

/**
 * What a result scores on its measure, between 0 and the measure's cap, in score units, and whether
 * a limit applied.
 */
export function measureScore(value: number, measure: Measure) {
  const raw = rawScore(value, measure.baseline, measure.goal)
  const cap = toScoreUnits(measure.cap)
  return {
    score: Math.min(Math.max(raw, 0), cap),
    belowBaseline: isBelowBaseline(value, measure),
    capped: raw > cap,
  }
}

export type ScoredResult = ReturnType<typeof measureScore> & { measure: Measure; value: number }

/**
 * One person's scores, in the order of the measures, and the weighted total. A missing result is a
 * null score, and then there is no total: the person is Incomplete.
 */
export type PersonScore =
  { scores: ScoredResult[]; total: number } | { scores: (ScoredResult | null)[]; total: null }

export function scorePerson(
  measures: readonly Measure[],
  results: readonly Result[],
  performerId: string,
  weights: readonly number[],
): PersonScore {
  // shortcut: a linear search per score, index the results if a team of hundreds makes sliders slow
  const scores = measures.map((measure) => {
    const result = results.find((r) => r.performerId === performerId && r.measureId === measure.id)
    if (!result) return null
    return { measure, value: result.value, ...measureScore(result.value, measure) }
  })
  if (!scores.every((scored) => scored !== null)) return { scores, total: null }
  const points = scores.map((scored) => scored.score)
  return { scores, total: totalScore(points, weights) }
}
