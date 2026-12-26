import { type Comparison, NEAR, type NearMiss, type PersonComparison } from '../logic/compare.ts'
import { SCORE_UNITS } from '../logic/rounding.ts'
import { higherIsBetter } from '../logic/score.ts'
import { WEIGHT_UNITS } from '../logic/weights.ts'
import type { Plan, Scenario } from '../types.ts'
import type { Words } from './terms.ts'

// Every word on the Compare screen, and how its figures are written.

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const signedDollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  signDisplay: 'exceptZero',
})

export const money = (cents: number) => dollars.format(cents / 100)
/** Without the cents when there are none. */
export const shortMoney = (cents: number) => money(cents).replace('.00', '')
/** With a true minus sign, as the sample table in docs/decisions/kickoff.md writes a loss. */
export const change = (cents: number) => signedDollars.format(cents / 100).replace('-', '−')
export const score = (units: number) => String(units / SCORE_UNITS)
export const weight = (units: number) => `${units / WEIGHT_UNITS}%`

/** What a plan pays, in words. */
// shortcut: fits the sample, where higher is better, Plan B has a minimum, and there is at least one
// person and one bonus for all. Word the other cases, and actual payouts, once a team can be entered (P2)
export function planRule(plan: Plan, { measures, performers }: Scenario): Words {
  if (plan.type === 'threshold') {
    const measure = measures.find(({ id }) => id === plan.measureId)
    return [
      `${plan.name} pays ${shortMoney(plan.payoutCents)} when ${measure?.name} is ${plan.threshold} or more, and nothing below that.`,
    ]
  }
  if (plan.type === 'scorecard') {
    const bonus = shortMoney(performers[0].bonusOpportunityCents)
    return [
      `${plan.name} pays the `,
      ['totalScore', 'total score'],
      ` as a percentage of ${bonus}, up to a ${plan.capPercent}% `,
      ['cap', 'cap'],
      ', and nothing below a ',
      ['minimum', 'minimum'],
      ` of ${plan.minScore}.`,
    ]
  }
  return []
}

// The marks state results and rules, never anything about the person.

/** What was missed, and what the plan pays there. It may be $0.00, so it is never called a loss. */
export function nearMissMark(
  { plan: i, points, wouldPayCents }: NearMiss,
  { total, rules }: PersonComparison,
  plans: Comparison['plans'],
) {
  const plan = plans[i]
  const rule = rules[i]
  if (plan.type === 'threshold' && rule.type === 'threshold') {
    const { measure, value } = rule.result
    const side = higherIsBetter(measure) ? 'below' : 'above'
    return `Near-miss under ${plan.name}: ${measure.name} at ${value} is ${rule.shortBy} ${side} the ${plan.threshold} that pays ${money(wouldPayCents)}.`
  }
  if (plan.type === 'scorecard') {
    return `Near-miss under ${plan.name}: a total score of ${score(total)} is ${score(points)} below the minimum of ${plan.minScore}. Without the minimum, it would pay ${money(wouldPayCents)}.`
  }
  throw new Error('A plan of actual payouts has no line to miss')
}

export const highScoreMark = (
  { total, difference }: PersonComparison,
  plans: Comparison['plans'],
) =>
  `High total score, lower pay: ${score(total)} is in the top quarter of the team, and ${plans[1].name} pays ${money(-difference)} less.`

/** For plans that pay on nothing but measures of "how much". Its study is Hong 2018 in docs/evidence.md. */
export const volumeWarning = (plans: readonly string[]) =>
  `${plans.join(' and ')} ${plans.length === 1 ? 'pays' : 'pay'} only for how much gets done, not how well. That can pull effort away from quality, though not always:`

const largest = ([first, ...level]: readonly PersonComparison[]) => {
  const amount = change(first.difference)
  return level.length > 0
    ? `${level.length + 1} people, ${amount} each`
    : `${first.performer.name}, ${amount}`
}

/** What kind of plan it is, for someone who has never seen it. planRule says what it pays. */
// shortcut: fits the sample, as planRule does
const kind = (plan: Plan, { measures }: Scenario) => {
  if (plan.type === 'threshold') {
    return `a bonus on ${measures.find(({ id }) => id === plan.measureId)?.name} alone`
  }
  return plan.type === 'scorecard' ? `a scorecard of ${measures.length} measures` : 'what was paid'
}

/** Why the second plan pays the largest losers what it does. Their working has the whole reason. It
 * must stay on one line, or it would push the sliders under it around. */
// shortcut: only for a scorecard, and only when those level are all under the minimum or have the same
// total, which is always so in the sample. Word the rest once a team can be entered (P2)
export function largestLossReason(
  people: readonly PersonComparison[],
  plans: Comparison['plans'],
): Words | null {
  const plan = plans[1]
  if (people.length === 0 || plan.type !== 'scorecard') return null
  const [{ performer, total, rules }] = people
  const under = people.every(
    ({ rules: [, rule] }) => rule.type === 'scorecard' && rule.belowMinimum,
  )
  if (under && people.length > 1) {
    return [['totalScore', 'Total scores'], ` under ${plan.minScore} pay $0`]
  }
  if (under)
    return [['totalScore', 'Total score'], ` ${score(total)}: under ${plan.minScore} pays $0`]
  if (people.some((person) => person.total !== total)) return null
  const capped = rules[1].type === 'scorecard' && rules[1].atPlanCap
  const percent = capped ? plan.capPercent : score(total)
  const bonus = shortMoney(performer.bonusOpportunityCents)
  return [['totalScore', 'Total score'], ` ${score(total)}: ${percent}% of ${bonus}`]
}

export const compareCopy = {
  invented: ', all invented',
  notice:
    'This tool models pay plans. It doesn’t decide them: the decision, and any legal review, belongs to your organization. For hourly staff, a formula bonus can change overtime pay, so the total cost may be understated.',
  lead: ([first, second]: Comparison['plans'], scenario: Scenario) =>
    `If last quarter repeated, with ${kind(second, scenario)} (${second.name}) in place of ${kind(first, scenario)} (${first.name}):`,
  gain: (count: number) => (count === 1 ? '1 person gains' : `${count} people gain`),
  lose: (count: number) => (count === 1 ? '1 person loses' : `${count} people lose`),
  same: (count: number) => `${count} the same`,
  largestGain: (people: readonly PersonComparison[]) => `Largest gain: ${largest(people)}`,
  largestLoss: (people: readonly PersonComparison[]) => `Largest loss: ${largest(people)}`,
  hideNames: 'Hide names',
  numbered: (place: number) => `Person ${place}`,
  replay: 'If last quarter repeated',
  atGoal: ['If everyone is at ', ['goal', 'goal']] satisfies Words,
  atMost: 'At most',
  noRule: 'No rule to apply',
  chart: 'Payout per person, if last quarter repeated',
  table: 'Payouts if last quarter repeated',
  nothing: '$0 under both plans',
  volumeStudy: 'Hong et al., 2018',
  volumeSource: 'https://doi.org/10.1111/iere.12278',
  marks: `A near-miss is ${score(NEAR)} score points or less below a plan’s threshold or minimum. A high total score is one in the top quarter of the team. Both limits are this tool’s own choices.`,
  swatches: 'The square beside a difference shows which plan pays that person more.',
  person: 'Person',
  total: 'Total score',
  difference: 'Difference',
  cost: 'Total cost',
}
