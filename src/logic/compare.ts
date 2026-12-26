import type { Performer, Scenario } from '../types.ts'
import { scorecardPayout, thresholdPayout } from './payout.ts'
import { payoutCents, toScoreUnits, totalScore } from './rounding.ts'
import { measureScore } from './score.ts'

export interface PersonComparison {
  performer: Performer
  /** In score units. */
  total: number
  /** In cents, first plan then second. */
  payouts: [number, number]
  /** Second plan minus first, in cents. */
  difference: number
}

/** Both plans' payouts for everyone, largest gain first. Weights are in the order of the measures. */
export function compare(scenario: Scenario, weights: readonly number[]) {
  const { measures, performers, results, plans, comparePlanIds } = scenario
  const [first, second] = comparePlanIds.map((id) => found(plans.find((plan) => plan.id === id)))

  const people = performers.map((performer): PersonComparison => {
    // shortcut: a missing result throws, P1-T1 leaves Incomplete people out instead
    const values = measures.map(
      ({ id }) =>
        found(results.find((r) => r.performerId === performer.id && r.measureId === id)).value,
    )
    const scores = values.map((value, i) => measureScore(value, measures[i]))
    const total = totalScore(scores, weights)
    const pays = (plan: typeof first) => {
      if (plan.type === 'scorecard') return scorecardPayout(plan, performer, total)
      const index = measures.findIndex((measure) => measure.id === plan.measureId)
      return thresholdPayout(plan, found(measures[index]), values[index])
    }
    const payouts: [number, number] = [pays(first), pays(second)]
    return { performer, total, payouts, difference: payouts[1] - payouts[0] }
  })

  const cost = (plan: 0 | 1) => people.reduce((sum, person) => sum + person.payouts[plan], 0)
  const most = [first, second].flatMap((plan) =>
    plan.type === 'threshold'
      ? plan.payoutCents
      : performers.map((p) => payoutCents(p.bonusOpportunityCents, toScoreUnits(plan.capPercent))),
  )
  return {
    plans: [first, second] as const,
    people: people.sort((a, b) => b.difference - a.difference),
    costs: [cost(0), cost(1)] as const,
    /** The most either plan can pay one person, so a chart's scale stays still while weights move. */
    mostCents: Math.max(...most),
  }
}

function found<T>(item: T | undefined): T {
  if (item === undefined) throw new Error('The scenario refers to something it does not contain')
  return item
}
