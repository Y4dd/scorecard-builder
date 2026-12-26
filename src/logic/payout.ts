import type {
  ActualPlan,
  Measure,
  Performer,
  Plan,
  ScorecardPlan,
  ThresholdPlan,
} from '../types.ts'
import { payoutCents, toScoreUnits } from './rounding.ts'
import { higherIsBetter, type ScoredResult } from './score.ts'

/** A fixed amount for reaching the threshold: at or above it, or at or below it when lower is better. */
export function thresholdPayout(plan: ThresholdPlan, measure: Measure, value: number) {
  const reached = higherIsBetter(measure) ? value >= plan.threshold : value <= plan.threshold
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

/** What was typed in as paid. Null when it is blank. */
export function actualPayout({ payoutsCents }: ActualPlan, { id }: Performer): number | null {
  // Not `payoutsCents[id]` alone: an id such as "constructor" would find something.
  return Object.hasOwn(payoutsCents, id) ? payoutsCents[id] : null
}

/** What a plan pays someone with every result. Null when it has no figure for them. */
export function planPayout(
  plan: Plan,
  performer: Performer,
  { scores, total }: { scores: readonly ScoredResult[]; total: number },
): number | null {
  if (plan.type === 'scorecard') return scorecardPayout(plan, performer, total)
  if (plan.type === 'actual') return actualPayout(plan, performer)
  const scored = scores.find(({ measure }) => measure.id === plan.measureId)
  if (!scored) throw new Error('The threshold plan names a measure the scenario does not have')
  return thresholdPayout(plan, scored.measure, scored.value)
}
