import type { Measure, Performer, ScorecardPlan, ThresholdPlan } from '../types.ts'
import { payoutCents, toScoreUnits } from './rounding.ts'

/** A fixed amount for reaching the threshold: at or above it, or at or below it when lower is better. */
export function thresholdPayout(plan: ThresholdPlan, { baseline, goal }: Measure, value: number) {
  const reached = goal > baseline ? value >= plan.threshold : value <= plan.threshold
  return reached ? plan.payoutCents : 0
}

/** The bonus opportunity times the total score, up to the plan's cap. Nothing below its minimum. */
export function scorecardPayout(plan: ScorecardPlan, performer: Performer, total: number): number {
  if (plan.minScore !== null && total < toScoreUnits(plan.minScore)) return 0
  return payoutCents(
    performer.bonusOpportunityCents,
    Math.min(total, toScoreUnits(plan.capPercent)),
  )
}
