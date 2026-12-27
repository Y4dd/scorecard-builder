import type { ActualPlan, Measure, Performer, Scenario } from '../types.ts'
import { hasDirection } from './measures.ts'
import { actualPayout } from './payout.ts'
import { isBelowBaseline } from './score.ts'

/** A new person. The name and the amount are still to be typed. */
export const newPerformer = (id: string): Performer => ({
  id,
  name: '',
  role: '',
  bonusOpportunityCents: Number.NaN,
})

/** Null when there is none, NaN while it isn't a number yet. */
export const resultOf = ({ results }: Scenario, performerId: string, measureId: string) =>
  results.find((one) => one.performerId === performerId && one.measureId === measureId)?.value ??
  null

/** The team with one result changed. Null leaves none, and the person is Incomplete. */
export function withResult(
  scenario: Scenario,
  performerId: string,
  measureId: string,
  value: number | null,
): Scenario {
  const others = scenario.results.filter(
    (one) => one.performerId !== performerId || one.measureId !== measureId,
  )
  const results = value === null ? others : [...others, { performerId, measureId, value }]
  return { ...scenario, results }
}

/** The team with what one plan of actual payouts paid one person. Null is a blank. */
export const withPayout = (
  scenario: Scenario,
  planId: string,
  performerId: string,
  cents: number | null,
): Scenario => ({
  ...scenario,
  plans: scenario.plans.map((plan) =>
    plan.type === 'actual' && plan.id === planId
      ? { ...plan, payoutsCents: { ...plan.payoutsCents, [performerId]: cents } }
      : plan,
  ),
})

/** The team with only these people. Everyone else goes with their results and their actual payouts. */
export function withOnly(scenario: Scenario, performers: Performer[]): Scenario {
  const ids = new Set(performers.map(({ id }) => id))
  return {
    ...scenario,
    performers,
    results: scenario.results.filter(({ performerId }) => ids.has(performerId)),
    plans: scenario.plans.map((plan) => {
      if (plan.type !== 'actual') return plan
      const kept = Object.entries(plan.payoutsCents).filter(([id]) => ids.has(id))
      return { ...plan, payoutsCents: Object.fromEntries(kept) }
    }),
  }
}

/** How many results and actual payouts these people have. */
export function countOf({ results, plans }: Scenario, performers: readonly Performer[]) {
  const ids = new Set(performers.map(({ id }) => id))
  const paid = plans.flatMap((plan) =>
    plan.type === 'actual' ? Object.entries(plan.payoutsCents) : [],
  )
  return {
    results: results.filter(({ performerId }) => ids.has(performerId)).length,
    payouts: paid.filter(([id, cents]) => cents !== null && ids.has(id)).length,
  }
}

/** The plans whose amounts are typed in per person. */
export const actualPlans = ({ plans }: Scenario) =>
  plans.filter((plan): plan is ActualPlan => plan.type === 'actual')

/** What the grid says about one person's figures. */
export function remarksOn(scenario: Scenario, performer: Performer) {
  const missing: Measure[] = []
  const short: { measure: Measure; value: number }[] = []
  for (const measure of scenario.measures) {
    const value = resultOf(scenario, performer.id, measure.id)
    if (value === null) missing.push(measure)
    // While one of the measure's figures is typed, there is no direction yet.
    else if (hasDirection(measure) && isBelowBaseline(value, measure))
      short.push({ measure, value })
  }
  const unpaid = actualPlans(scenario).filter((plan) => actualPayout(plan, performer) === null)
  return { missing, short, unpaid }
}
