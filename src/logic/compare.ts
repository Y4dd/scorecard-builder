import type { Measure, Performer, Plan, Scenario, ThresholdPlan } from '../types.ts'
import {
  actualPayout,
  planPayout,
  reaches,
  scorecardPayout,
  thresholdPayout,
  underMinimum,
} from './payout.ts'
import { distance, payoutCents, rawScore, toScoreUnits, totalScore } from './rounding.ts'
import { type ScoredResult, scorePerson } from './score.ts'

/** Under a threshold or a minimum by this much or less is a near-miss: 5 score points. */
export const NEAR = toScoreUnits(5)

/** How a plan came to what it pays someone: the facts a reason is worded from. */
export type PayRule =
  | {
      type: 'threshold'
      /** The measure the plan looks at, with the person's result and score on it. */
      result: ScoredResult
      reached: boolean
      /** How far the result is from the threshold, in the measure's unit. 0 when reached. */
      shortBy: number
    }
  | { type: 'scorecard'; belowMinimum: boolean; atPlanCap: boolean }
  | { type: 'actual' }

export interface NearMiss {
  /** Which plan of the pair. */
  plan: 0 | 1
  /** How far under the line, in score units. */
  points: number
  /** What the plan would pay without the miss, in cents. As it is, it pays nothing. */
  wouldPayCents: number
}

export interface PersonComparison {
  performer: Performer
  /** In score units. */
  total: number
  /** In cents, first plan then second. */
  payouts: [number, number]
  /** Second plan minus first, in cents. */
  difference: number
  /** One per measure, in the order of the measures. */
  scores: ScoredResult[]
  /** First plan then second. */
  rules: [PayRule, PayRule]
  nearMisses: NearMiss[]
  /** Loses money, with a total in the top quarter of the people compared and above the lowest. */
  highScorerWhoLoses: boolean
}

/** Someone who can't be compared. Their payouts are in neither plan's total. */
export interface LeftOut {
  performer: Performer
  /** The measures without a result for them. Each counts, also when neither plan pays on it. */
  missing: Measure[]
  /** The compared plans of actual payouts with no amount for them. */
  unpaid: Plan[]
}

/** Both plans' payouts for everyone, largest gain first. Weights are in the order of the measures. */
export function compare(scenario: Scenario, weights: readonly number[]) {
  const { measures, performers, results, plans, comparePlanIds } = scenario
  const [first, second] = comparePlanIds.map((id) => found(plans.find((plan) => plan.id === id)))

  const compared: Omit<PersonComparison, 'highScorerWhoLoses'>[] = []
  const leftOut: LeftOut[] = []
  for (const performer of performers) {
    const scored = scorePerson(measures, results, performer.id, weights)
    const before = scored.total === null ? null : planPayout(first, performer, scored)
    const after = scored.total === null ? null : planPayout(second, performer, scored)
    if (scored.total === null || before === null || after === null) {
      const missing = measures.filter((_, i) => scored.scores[i] === null)
      const unpaid = [first, second].filter(
        (plan) => plan.type === 'actual' && actualPayout(plan, performer) === null,
      )
      leftOut.push({ performer, missing, unpaid })
      continue
    }
    const one = applyRule(first, performer, scored.scores, scored.total)
    const two = applyRule(second, performer, scored.scores, scored.total)
    compared.push({
      performer,
      total: scored.total,
      payouts: [before, after],
      difference: after - before,
      scores: scored.scores,
      rules: [one.rule, two.rule],
      nearMisses: [one.near, two.near].flatMap((near, i) =>
        near ? { plan: i as 0 | 1, ...near } : [],
      ),
    })
  }

  // The top quarter, rounded up. Everyone level with the last of them is in it too, unless that is
  // everyone: a total that nobody is below is not a high one.
  const totals = compared.map((person) => person.total).sort((a, b) => b - a)
  const high = totals[Math.ceil(totals.length / 4) - 1]
  const low = totals[totals.length - 1]
  const people = compared
    .map((person) => ({
      ...person,
      highScorerWhoLoses: person.difference < 0 && person.total >= high && person.total > low,
    }))
    .sort((a, b) => b.difference - a.difference)

  const cost = (plan: 0 | 1) => people.reduce((sum, person) => sum + person.payouts[plan], 0)
  const most = [first, second].flatMap((plan, i) => {
    if (plan.type === 'threshold') return plan.payoutCents
    if (plan.type === 'actual') return people.map((person) => person.payouts[i])
    // A plan's cap can be far above what the measures' caps let anyone total.
    const highest = Math.max(...measures.map((measure) => measure.cap))
    const cap = toScoreUnits(Math.min(plan.capPercent, highest))
    return performers.map((p) => payoutCents(p.bonusOpportunityCents, cap))
  })

  /** What a plan's rule would cost the same people. Null for actual payouts, which have no rule. */
  const costIf = (plan: Plan, total: number, paysAt: (plan: ThresholdPlan) => number) => {
    if (plan.type === 'actual') return null
    return people.reduce((sum, { performer }) => {
      const pays =
        plan.type === 'threshold' ? paysAt(plan) : scorecardPayout(plan, performer, total)
      return sum + pays
    }, 0)
  }
  const atGoal = (plan: Plan) =>
    costIf(plan, toScoreUnits(100), (threshold) => {
      const measure = found(measures.find(({ id }) => id === threshold.measureId))
      return thresholdPayout(threshold, measure, measure.goal)
    })
  const caps = measures.map((measure) => toScoreUnits(measure.cap))
  const best = totalScore(caps, weights)
  const atMost = (plan: Plan, total = best) =>
    costIf(plan, total, (threshold) => threshold.payoutCents)

  /** True when a plan pays on nothing but measures that count "how much". */
  const volumeOnly = (plan: Plan) =>
    plan.type !== 'actual' &&
    measures
      .filter((measure, i) =>
        plan.type === 'threshold' ? measure.id === plan.measureId : weights[i] > 0,
      )
      .every((measure) => measure.countsVolume)

  const gain = people.filter((person) => person.difference > 0).length
  const lose = people.filter((person) => person.difference < 0).length
  const level = (last: 0 | -1) =>
    people.filter(({ difference }) => difference === people.at(last)?.difference)
  return {
    plans: [first, second] as const,
    people,
    leftOut,
    /** If last period repeated. */
    costs: [cost(0), cost(1)] as const,
    /** If everyone compared were exactly at every goal. */
    atGoalCosts: [atGoal(first), atGoal(second)] as const,
    /** If everyone compared earned the most each plan can pay. */
    maxCosts: [atMost(first), atMost(second)] as const,
    counts: { gain, lose, same: people.length - gain - lose },
    /** Everyone level with the largest gain. Empty when nobody gains. */
    largestGains: gain > 0 ? level(0) : [],
    /** Everyone level with the largest loss. Empty when nobody loses. */
    largestLosses: lose > 0 ? level(-1) : [],
    volumeOnly: [volumeOnly(first), volumeOnly(second)] as const,
    /** The most either plan pays or paid one person: a chart scale that stays put as weights move. */
    mostCents: Math.max(0, ...most),
    /** The most either plan costs or could cost with any weights, for a column that keeps its width. */
    mostCostCents: Math.max(
      ...[cost(0), cost(1)],
      ...[first, second].map((plan) => atMost(plan, Math.max(...caps)) ?? 0),
    ),
  }
}

export type Comparison = ReturnType<typeof compare>

/** Everyone whose difference is furthest from what it was, in cents. Empty when nobody's changed. */
export function biggestChange(before: Comparison, after: Comparison) {
  const changes = after.people.map(({ performer, difference: to }) => {
    const was = before.people.find((person) => person.performer.id === performer.id)
    return { performer, from: found(was).difference, to }
  })
  const size = ({ from, to }: { from: number; to: number }) => Math.abs(to - from)
  const most = Math.max(0, ...changes.map(size))
  return changes.filter((one) => most > 0 && size(one) === most)
}

/** How one plan treats someone: its rule's outcome, and what a near-miss cost. */
function applyRule(
  plan: Plan,
  performer: Performer,
  scores: readonly ScoredResult[],
  total: number,
): { rule: PayRule; near: Omit<NearMiss, 'plan'> | null } {
  if (plan.type === 'actual') return { rule: { type: 'actual' }, near: null }
  if (plan.type === 'scorecard') {
    const points = underMinimum(plan, total)
    const belowMinimum = points > 0
    const atPlanCap = !belowMinimum && total > toScoreUnits(plan.capPercent)
    const near =
      belowMinimum && points <= NEAR
        ? { points, wouldPayCents: scorecardPayout({ ...plan, minScore: null }, performer, total) }
        : null
    return { rule: { type: 'scorecard', belowMinimum, atPlanCap }, near }
  }
  const result = found(scores.find(({ measure }) => measure.id === plan.measureId))
  const { measure, value } = result
  const reached = reaches(plan, measure, value)
  const shortBy = reached ? 0 : distance(plan.threshold, value)
  // Raw scores: with the floor of 0 or the cap, a result far from the threshold could look close.
  const raw = (figure: number) => rawScore(figure, measure.baseline, measure.goal)
  const points = raw(plan.threshold) - raw(value)
  const near = !reached && points <= NEAR ? { points, wouldPayCents: plan.payoutCents } : null
  return { rule: { type: 'threshold', result, reached, shortBy }, near }
}

function found<T>(item: T | undefined): T {
  if (item === undefined) throw new Error('The scenario refers to something it does not contain')
  return item
}
