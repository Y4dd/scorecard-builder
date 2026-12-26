import type { Performer, Scenario } from '../types.ts'
import { planPayout } from './payout.ts'
import { payoutCents, toScoreUnits } from './rounding.ts'
import { scorePerson } from './score.ts'

export interface PersonComparison {
  performer: Performer
  /** In score units. */
  total: number
  /** In cents, first plan then second. */
  payouts: [number, number]
  /** Second plan minus first, in cents. */
  difference: number
}

/** Someone who can't be compared. Their payouts are in neither plan's total. */
export interface LeftOut {
  performer: Performer
  /** Incomplete: a result is missing. Otherwise a compared plan has a blank actual payout for them. */
  reason: 'incomplete' | 'noActualPayout'
}

/** Both plans' payouts for everyone, largest gain first. Weights are in the order of the measures. */
export function compare(scenario: Scenario, weights: readonly number[]) {
  const { measures, performers, results, plans, comparePlanIds } = scenario
  const [first, second] = comparePlanIds.map((id) => found(plans.find((plan) => plan.id === id)))

  const people: PersonComparison[] = []
  const leftOut: LeftOut[] = []
  for (const performer of performers) {
    const scored = scorePerson(measures, results, performer.id, weights)
    if (scored.total === null) {
      leftOut.push({ performer, reason: 'incomplete' })
      continue
    }
    const before = planPayout(first, performer, scored)
    const after = planPayout(second, performer, scored)
    if (before === null || after === null) {
      leftOut.push({ performer, reason: 'noActualPayout' })
      continue
    }
    const difference = after - before
    people.push({ performer, total: scored.total, payouts: [before, after], difference })
  }

  const cost = (plan: 0 | 1) => people.reduce((sum, person) => sum + person.payouts[plan], 0)
  const most = [first, second].flatMap((plan, i) => {
    if (plan.type === 'threshold') return plan.payoutCents
    if (plan.type === 'actual') return people.map((person) => person.payouts[i])
    const cap = toScoreUnits(plan.capPercent)
    return performers.map((p) => payoutCents(p.bonusOpportunityCents, cap))
  })
  return {
    plans: [first, second] as const,
    people: people.sort((a, b) => b.difference - a.difference),
    leftOut,
    costs: [cost(0), cost(1)] as const,
    /** The most either plan pays or paid one person: a chart scale that stays put as weights move. */
    mostCents: Math.max(0, ...most),
  }
}

function found<T>(item: T | undefined): T {
  if (item === undefined) throw new Error('The scenario refers to something it does not contain')
  return item
}
