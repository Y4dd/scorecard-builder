import { SCORE_UNITS } from '../logic/rounding.ts'
import { WEIGHT_UNITS } from '../logic/weights.ts'
import type { Plan, Scenario } from '../types.ts'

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
// shortcut: fits the sample, where higher is better, everyone has the same bonus and Plan B has a
// minimum. Word the other cases, and actual payouts, once a team can be entered (P2)
export function planRule(plan: Plan, { measures, performers }: Scenario) {
  if (plan.type === 'threshold') {
    const measure = measures.find(({ id }) => id === plan.measureId)
    return `${plan.name} pays ${shortMoney(plan.payoutCents)} when ${measure?.name} is ${plan.threshold} or more, and nothing below that.`
  }
  if (plan.type === 'scorecard') {
    const bonus = shortMoney(performers[0].bonusOpportunityCents)
    return `${plan.name} pays the total score as a percentage of ${bonus}, up to ${plan.capPercent}%, and nothing below a score of ${plan.minScore}.`
  }
}

export const compareCopy = {
  invented: 'Every name and figure here is invented.',
  notice:
    'This tool models pay plans. It doesn’t decide them: the decision, and any legal review, belongs to your organization. For hourly staff, a formula bonus can change overtime pay, so the total cost may be understated.',
  weights: 'Weights',
  weightsHint:
    'How much each measure counts toward the total score. Move one and the others adjust, so they always total 100%.',
  chart: (first: string, second: string) =>
    `Payout per person under ${first} and ${second}, if last quarter repeated`,
  chartOrder: 'Largest gain first. The table below has the same figures.',
  table: 'Payouts if last quarter repeated',
  nothing: '$0 under both plans',
  swatches: 'The square beside a difference shows which plan pays that person more.',
  person: 'Person',
  total: 'Total score',
  difference: 'Difference',
  cost: 'Total cost',
}
