import type { ActualPlan, Plan, Scenario } from '../types.ts'
import { actualPayout } from './payout.ts'
import type { Problem } from './validate.ts'

/** A new plan, whose name and own figures are still to be typed. */
export function newPlan(type: Plan['type'], id: string): Plan {
  const plan = { id, name: '' }
  if (type === 'threshold') {
    return { ...plan, type, measureId: '', threshold: Number.NaN, payoutCents: Number.NaN }
  }
  if (type === 'scorecard') return { ...plan, type, minScore: null, capPercent: 120 }
  return { ...plan, type, payoutsCents: {} }
}

/** Puts a plan in the first or second place of the pair. The plan in the other place swaps with it. */
export function withCompared(scenario: Scenario, place: 0 | 1, id: string): Scenario {
  const pair: Scenario['comparePlanIds'] = [...scenario.comparePlanIds]
  if (pair[1 - place] === id) pair.reverse()
  else pair[place] = id
  return { ...scenario, comparePlanIds: pair }
}

/** Whether a figure that a plan's sentence states is wrong: one of its own, or a bonus it pays from.
 * The sentence would then say what nobody typed, such as "$500" for 499.999. */
export const isUnclear = (plan: Plan, problems: readonly Problem[]) =>
  problems.some(
    (problem) =>
      problem.plan?.id === plan.id || (plan.type === 'scorecard' && problem.field === 'bonus'),
  )

/** How many people have an amount in a plan of actual payouts. */
export const amountsIn = ({ performers }: Scenario, plan: ActualPlan) =>
  performers.filter((performer) => actualPayout(plan, performer) !== null).length

/** The team without a plan and its amounts. Only for one that isn't compared. */
export const withoutPlan = (scenario: Scenario, planId: string): Scenario => ({
  ...scenario,
  plans: scenario.plans.filter(({ id }) => id !== planId),
})
