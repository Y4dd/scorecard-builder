import type { Comparison, PersonComparison } from '../logic/compare.ts'
import { rawScore, toScoreUnits } from '../logic/rounding.ts'
import { higherIsBetter, type ScoredResult } from '../logic/score.ts'
import { figure, list, money, pays, score, weight } from './compare.ts'
import type { Words } from './terms.ts'

// The working behind a payout, and the reason for a loss. Both state results and rules, never anything
// about the person. The sums show every figure that is used, as it is used, so they can be redone by hand
// (docs/decisions/phase-0.md, P0-T1).

type Plans = Comparison['plans']

/** Which side of a baseline or a threshold a result is on when it hasn't reached it. */
const shortSide = ({ measure }: ScoredResult) => (higherIsBetter(measure) ? 'below' : 'above')

/** A result with the two figures its score is worked out from. */
export const resultLine = ({ measure, value }: ScoredResult) =>
  `${measure.name}: ${figure(value)} (baseline ${figure(measure.baseline)}, goal ${figure(measure.goal)})`

/** One figure taken from another. In brackets if it is below zero, or two minus signs would meet. */
const minus = (from: number, taken: number) =>
  `${figure(from)} − ${taken < 0 ? `(${figure(taken)})` : figure(taken)}`

/** From a result to its score, before and after the limits. */
export function scoreSum(result: ScoredResult) {
  const { measure, value, belowBaseline, capped } = result
  const { baseline, goal, cap } = measure
  const [way, whole] = higherIsBetter(measure)
    ? [minus(value, baseline), minus(goal, baseline)]
    : [minus(baseline, value), minus(baseline, goal)]
  const raw = score(rawScore(value, baseline, goal))
  const sum = `(${way}) ÷ (${whole}) × 100 = ${raw}`
  if (capped) return `${sum}, capped at ${figure(cap)}`
  return belowBaseline ? `${sum}, ${shortSide(result)} the baseline, so 0` : sum
}

/** From the scores to the total. Points per measure aren't shown, because rounding them changes payouts. */
export const totalSum = (
  { scores, total }: Pick<PersonComparison, 'scores' | 'total'>,
  weights: readonly number[],
) =>
  `${scores.map((one, i) => `${score(one.score)} × ${weight(weights[i])}`).join(' + ')} = ${score(total)}`

/** From the total, or a result, to what one plan pays. */
export function paySum(
  { performer, total, payouts, rules }: PersonComparison,
  plans: Plans,
  i: 0 | 1,
) {
  const plan = plans[i]
  const rule = rules[i]
  const amount = money(payouts[i])
  if (plan.type === 'threshold' && rule.type === 'threshold') {
    const { measure, value } = rule.result
    const orMore = higherIsBetter(measure) ? 'or more' : 'or less'
    const side = rule.reached
      ? `${figure(plan.threshold)} ${orMore}`
      : `${shortSide(rule.result)} ${figure(plan.threshold)}`
    return `${measure.name}: ${figure(value)} is ${side}, so ${amount}`
  }
  if (plan.type === 'scorecard' && rule.type === 'scorecard') {
    const bonus = money(performer.bonusOpportunityCents)
    const cap = figure(plan.capPercent)
    if (rule.belowMinimum)
      return `${score(total)} is below the minimum of ${figure(plan.minScore ?? 0)}, so ${amount}`
    if (rule.atPlanCap) {
      return `${score(total)} is above the cap of ${cap}, so ${bonus} × ${cap}% = ${amount}`
    }
    return `${bonus} × ${score(total)}% = ${amount}`
  }
  return `${amount}, as entered`
}

/** What one plan pays someone, and the rule behind it, as a sentence. */
function payReason(
  { total, payouts, rules, nearMisses }: PersonComparison,
  plans: Plans,
  i: 0 | 1,
) {
  const plan = plans[i]
  const rule = rules[i]
  const paid = `${plan.name} ${pays(plan)} ${money(payouts[i])}`
  // That sentence is already under the person's figures, and gives the distance and the amount.
  if (nearMisses.some((miss) => miss.plan === i)) return `${paid}, for the near-miss above.`
  if (plan.type === 'threshold' && rule.type === 'threshold') {
    const { measure, value } = rule.result
    const meets = rule.reached ? 'meets' : 'doesn’t meet'
    return `${paid} on ${measure.name} alone, because ${figure(value)} ${meets} the threshold of ${figure(plan.threshold)}.`
  }
  if (plan.type === 'scorecard' && rule.type === 'scorecard') {
    const on = `${paid} on a total score of ${score(total)}`
    if (rule.belowMinimum) return `${on}, because the minimum is ${figure(plan.minScore ?? 0)}.`
    if (rule.atPlanCap) return `${on}, because it counts no more than ${figure(plan.capPercent)}.`
    return `${on}.`
  }
  return `${paid}, as entered.`
}

/** The results that score less than 100, the one that takes the most off the total first. */
export function shortfalls({ scores }: PersonComparison, weights: readonly number[]) {
  const full = toScoreUnits(100)
  return scores
    .map((one, i) => ({ ...one, effect: (full - one.score) * weights[i] }))
    .filter(({ effect }) => effect > 0)
    .sort((a, b) => b.effect - a.effect)
}

/** Why the second plan pays someone less than the first. Null when it doesn't. */
export function lossReason(person: PersonComparison, plans: Plans, weights: readonly number[]) {
  if (person.difference >= 0) return null
  const reason = [payReason(person, plans, 0), payReason(person, plans, 1)]

  const rule = person.rules[1]
  const under = shortfalls(person, weights)
  if (rule.type === 'scorecard' && !rule.atPlanCap && under.length > 0) {
    const listed = under.map((one) => {
      const { measure, value, belowBaseline } = one
      const base = belowBaseline
        ? `, ${shortSide(one)} the baseline of ${figure(measure.baseline)}`
        : ''
      return `${measure.name} (${figure(value)}, goal ${figure(measure.goal)}${base})`
    })
    const order = under.length > 1 ? ', largest effect on the total first' : ''
    reason.push(`Short of the goal${order}: ${listed.join(', ')}.`)
  }
  return { heading: `Why ${plans[1].name} ${pays(plans[1])} less`, text: reason.join(' ') }
}

export const workingCopy = {
  hint: 'Choose a name to see how the pay is worked out, or a dotted word to see what it means.',
  scoreStep: [
    'Score each result: 0 at the ',
    ['baseline', 'baseline'],
    ', 100 at the goal',
  ] satisfies Words,
  totalStep: 'Multiply each score by its weight, and add them up',
  payStep: 'Apply each plan’s rule',
  /** In place of what the plans pay someone, when one of them is an actual payout nobody typed in. */
  unpaid: (plans: readonly { name: string }[]) =>
    `No amount is entered for ${list.format(plans.map(({ name }) => name))}, so the plans aren’t compared for this person.`,
  rounding: 'Scores and the total are rounded to 4 decimals, and pay to the cent.',
}
