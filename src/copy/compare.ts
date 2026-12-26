import { SCORE_UNITS } from '../logic/rounding.ts'
import { WEIGHT_UNITS } from '../logic/weights.ts'

// Every word on the Compare screen, and how its figures are written.

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const signedDollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  signDisplay: 'exceptZero',
})

export const money = (cents: number) => dollars.format(cents / 100)
/** With a true minus sign, as the sample table in docs/decisions/kickoff.md writes a loss. */
export const change = (cents: number) => signedDollars.format(cents / 100).replace('-', '−')
export const score = (units: number) => String(units / SCORE_UNITS)
export const weight = (units: number) => `${units / WEIGHT_UNITS}%`

export const compareCopy = {
  invented: 'Every name and figure here is invented.',
  notice:
    'This tool models pay plans. It doesn’t decide them: the decision, and any legal review, belongs to your organization. For hourly staff, a formula bonus can change overtime pay, so the total cost may be understated.',
  weights: 'Weights',
  weightsHint: 'Move one and the others adjust, so they always total 100%.',
  chart: (first: string, second: string) =>
    `Payout per person under ${first} and ${second}, if last quarter repeated`,
  chartOrder: 'Largest gain first. The table below has the same figures.',
  table: 'Payouts if last quarter repeated',
  swatches: 'The square beside a difference shows which plan pays that person more.',
  person: 'Person',
  total: 'Total score',
  difference: 'Difference',
  cost: 'Total cost',
}
