import type { Measure } from '../types.ts'
import { rawScore, toScoreUnits } from './rounding.ts'

/** What a result scores on its measure, between 0 and the measure's cap. In score units. */
export function measureScore(value: number, { baseline, goal, cap }: Measure): number {
  return Math.min(Math.max(rawScore(value, baseline, goal), 0), toScoreUnits(cap))
}
