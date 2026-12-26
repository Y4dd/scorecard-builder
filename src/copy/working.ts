import type { Comparison, PersonComparison } from '../logic/compare.ts'
import { rawScore, toScoreUnits } from '../logic/rounding.ts'
import { higherIsBetter, type ScoredResult } from '../logic/score.ts'
import { money, score, weight } from './compare.ts'
import type { Words } from './terms.ts'

// The working behind a payout, and the reason for a loss. Both state results and rules, never anything
// about the person. The sums show every figure that is used, as it is used, so they can be redone by hand
// (docs/decisions/phase-0.md, P0-T1).

type Plans = Comparison['plans']

/** Which side of a baseline or a threshold a result is on when it hasn't reached it. */
const shortSide = ({ measure }: ScoredResult) => (higherIsBetter(measure) ? 'below' : 'above')

/** A result with the two figures its score is worked out from. */
export const resultLine = ({ measure, value }: ScoredResult) =>
  `${measure.name}: ${value} (baseline ${measure.baseline}, goal ${measure.goal})`

/** From a result to its score, before and after the limits. */
export function scoreSum(result: ScoredResult) {
  const { measure, value, belowBaseline, capped } = result
  const { baseline, goal, cap } = measure
  const [way, whole] = higherIsBetter(measure)
    ? [`${value} − ${baseline}`, `${goal} − ${baseline}`]
    : [`${baseline} − ${value}`, `${baseline} − ${goal}`]
  const raw = score(rawScore(value, baseline, goal)).replace('-', '−')
  const sum = `(${way}) ÷ (${whole}) × 100 = ${raw}`
  if (capped) return `${sum}, capped at ${cap}`
  return belowBaseline ? `${sum}, ${shortSide(result)} the baseline, so 0` : sum
}

/** From the scores to the total. Points per measure aren't shown, because rounding them changes payouts. */
export const totalSum = ({ scores, total }: PersonComparison, weights: readonly number[]) =>
  `${scores.map((one, i) => `${score(one.score)} × ${weight(weights[i])}`).join(' + ')} = ${score(total)}`

/** From the total, or a result, to what one plan pays. */
export function paySum(
  { performer, total, payouts, rules }: PersonComparison,
  plans: Plans,
  i: 0 | 1,
) {
  const plan = plans[i]
  const rule = rules[i]
  const pays = money(payouts[i])
  if (plan.type === 'threshold' && rule.type === 'threshold') {
    const { measure, value } = rule.result
    const orMore = higherIsBetter(measure) ? 'or more' : 'or less'
    const side = rule.reached
      ? `${plan.threshold} ${orMore}`
      : `${shortSide(rule.result)} ${plan.threshold}`
    return `${measure.name}: ${value} is ${side}, so ${pays}`
  }
  if (plan.type === 'scorecard' && rule.type === 'scorecard') {
    const bonus = money(performer.bonusOpportunityCents)
    if (rule.belowMinimum)
      return `${score(total)} is below the minimum of ${plan.minScore}, so ${pays}`
    if (rule.atPlanCap) {
      return `${score(total)} is above the cap of ${plan.capPercent}, so ${bonus} × ${plan.capPercent}% = ${pays}`
    }
    return `${bonus} × ${score(total)}% = ${pays}`
  }
  return `${pays}, as entered`
}

/** What one plan pays someone, and the rule behind it, as a sentence. */
function payReason(
  { total, payouts, rules, nearMisses }: PersonComparison,
  plans: Plans,
  i: 0 | 1,
) {
  const plan = plans[i]
  const rule = rules[i]
  const pays = `${plan.name} pays ${money(payouts[i])}`
  // That sentence is already under the person's figures, and gives the distance and the amount.
  if (nearMisses.some((miss) => miss.plan === i)) return `${pays}, for the near-miss above.`
  if (plan.type === 'threshold' && rule.type === 'threshold') {
    const { measure, value } = rule.result
    const meets = rule.reached ? 'meets' : 'doesn’t meet'
    return `${pays} on ${measure.name} alone, because ${value} ${meets} the threshold of ${plan.threshold}.`
  }
  if (plan.type === 'scorecard' && rule.type === 'scorecard') {
    const on = `${pays} on a total score of ${score(total)}`
    if (rule.belowMinimum) return `${on}, because the minimum is ${plan.minScore}.`
    if (rule.atPlanCap) return `${on}, because it counts no more than ${plan.capPercent}.`
    return `${on}.`
  }
  return `${plan.name} paid ${money(payouts[i])}.`
}

/** Why the second plan pays someone less than the first. Null when it doesn't. */
export function lossReason(person: PersonComparison, plans: Plans, weights: readonly number[]) {
  if (person.difference >= 0) return null
  const reason = [payReason(person, plans, 0), payReason(person, plans, 1)]

  const rule = person.rules[1]
  const full = toScoreUnits(100)
  const effect = (one: ScoredResult) => (full - one.score) * weights[person.scores.indexOf(one)]
  const under = person.scores.filter((one) => effect(one) > 0).sort((a, b) => effect(b) - effect(a))
  if (rule.type === 'scorecard' && !rule.atPlanCap && under.length > 0) {
    const listed = under.map((one) => {
      const { measure, value, belowBaseline } = one
      const base = belowBaseline ? `, ${shortSide(one)} the baseline of ${measure.baseline}` : ''
      return `${measure.name} (${value}, goal ${measure.goal}${base})`
    })
    const order = under.length > 1 ? ', largest effect on the total first' : ''
    reason.push(`Short of the goal${order}: ${listed.join(', ')}.`)
  }
  return { heading: `Why ${plans[1].name} pays less`, text: reason.join(' ') }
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
  rounding: 'Scores and the total are rounded to 4 decimals, and pay to the cent.',
}
