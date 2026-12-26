import type { Measure, Performer, Plan, Scenario } from '../types.ts'
import { actualPayout } from './payout.ts'
import { SCORE_UNITS, toScoreUnits } from './rounding.ts'
import { FULL_WEIGHT } from './weights.ts'

/** What is wrong and where. The words for each are in src/copy/validate.ts. */
export interface Problem {
  code:
    | 'weightTotal'
    | 'weight'
    | 'goalIsBaseline'
    | 'measureCap'
    | 'planCap'
    | 'minimumAboveCap'
    | 'decimals'
    | 'notANumber'
    | 'money'
    | 'noMeasure'
  field?:
    | 'baseline'
    | 'goal'
    | 'cap'
    | 'minimum'
    | 'threshold'
    | 'result'
    | 'bonus'
    | 'payout'
    | 'actualPayout'
  measure?: Measure
  plan?: Plan
  performer?: Performer
  /** For weightTotal. */
  totalTenths?: number
}

const isMoney = (cents: number) => Number.isSafeInteger(cents) && cents >= 0
// Ask only about a finite number: toScoreUnits throws on NaN and Infinity.
const fitsScore = (points: number) => toScoreUnits(points) / SCORE_UNITS === points

/**
 * The figures and plan rules that would stop a comparison or make it wrong.
 * shortcut: a compared plan that doesn't exist and two results for one person and measure aren't
 * checked, the saved-data and import checks have to (Phase 2).
 */
export function validate({ measures, performers, results, plans }: Scenario): Problem[] {
  const problems: Problem[] = []
  const add = (problem: Problem) => problems.push(problem)

  for (const measure of measures) {
    const { baseline, goal, weightTenths, cap } = measure
    if (!Number.isFinite(baseline)) add({ code: 'notANumber', field: 'baseline', measure })
    if (!Number.isFinite(goal)) add({ code: 'notANumber', field: 'goal', measure })
    if (baseline === goal) add({ code: 'goalIsBaseline', measure })
    if (!Number.isInteger(weightTenths) || weightTenths < 0 || weightTenths > FULL_WEIGHT) {
      add({ code: 'weight', measure })
    }
    if (!Number.isFinite(cap)) add({ code: 'notANumber', field: 'cap', measure })
    else if (cap < 100) add({ code: 'measureCap', measure })
    else if (!fitsScore(cap)) add({ code: 'decimals', field: 'cap', measure })
  }
  // A total of weights that are wrong in themselves would only confuse.
  const totalTenths = measures.reduce((sum, measure) => sum + measure.weightTenths, 0)
  if (totalTenths !== FULL_WEIGHT && !problems.some(({ code }) => code === 'weight')) {
    add({ code: 'weightTotal', totalTenths })
  }

  for (const performer of performers) {
    if (!isMoney(performer.bonusOpportunityCents)) {
      add({ code: 'money', field: 'bonus', performer })
    }
  }
  for (const { performerId, measureId, value } of results) {
    if (Number.isFinite(value)) continue
    const performer = performers.find(({ id }) => id === performerId)
    const measure = measures.find(({ id }) => id === measureId)
    add({ code: 'notANumber', field: 'result', performer, measure })
  }

  for (const plan of plans) {
    if (plan.type === 'threshold') {
      if (!measures.some(({ id }) => id === plan.measureId)) add({ code: 'noMeasure', plan })
      if (!Number.isFinite(plan.threshold)) add({ code: 'notANumber', field: 'threshold', plan })
      if (!isMoney(plan.payoutCents)) add({ code: 'money', field: 'payout', plan })
    } else if (plan.type === 'scorecard') {
      const { minScore, capPercent } = plan
      if (!Number.isFinite(capPercent)) add({ code: 'notANumber', field: 'cap', plan })
      else if (capPercent < 0) add({ code: 'planCap', plan })
      else if (!fitsScore(capPercent)) add({ code: 'decimals', field: 'cap', plan })
      if (minScore === null) continue
      if (!Number.isFinite(minScore)) add({ code: 'notANumber', field: 'minimum', plan })
      else if (!fitsScore(minScore)) add({ code: 'decimals', field: 'minimum', plan })
      else if (minScore > capPercent) add({ code: 'minimumAboveCap', plan })
    } else {
      for (const performer of performers) {
        const cents = actualPayout(plan, performer)
        if (cents !== null && !isMoney(cents)) {
          add({ code: 'money', field: 'actualPayout', plan, performer })
        }
      }
    }
  }
  return problems
}
