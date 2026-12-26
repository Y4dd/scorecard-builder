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

/** At or above the threshold, or at or below it when lower is better. */
export const reaches = ({ threshold }: ThresholdPlan, measure: Measure, value: number) =>
  higherIsBetter(measure) ? value >= threshold : value <= threshold

/** A fixed amount for reaching the threshold. */
export function thresholdPayout(plan: ThresholdPlan, measure: Measure, value: number) {
  return reaches(plan, measure, value) ? plan.payoutCents : 0
}

/** How far a total is under the plan's minimum, in score units. 0 when it qualifies. */
export const underMinimum = ({ minScore }: ScorecardPlan, total: number) =>
  minScore === null ? 0 : Math.max(toScoreUnits(minScore) - total, 0)

/** The bonus opportunity times the total score, up to the plan's cap. Nothing below its minimum. */
export function scorecardPayout(plan: ScorecardPlan, performer: Performer, total: number): number {
  if (underMinimum(plan, total) > 0) return 0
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
