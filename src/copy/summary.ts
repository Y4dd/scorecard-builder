import type { Comparison, PersonComparison } from '../logic/compare.ts'
import { appName } from './app.ts'
import { figure, money } from './compare.ts'
import { paySum, shortfalls } from './working.ts'

// The words that only the Summary has. It is read on paper, later, by people who may not know the tool, so
// it names the period in full and has no word that needs a click to be explained.

const quarters = ['first', 'second', 'third', 'fourth']

/** "2026-Q3" is the third quarter of 2026. */
function quarterOf(period: string) {
  const [, year, quarter] = /^(\d{4})-Q([1-4])$/.exec(period.trim()) ?? []
  return year && `${quarters[Number(quarter) - 1]} quarter of ${year}`
}

/** The period in a sentence. One that isn't a quarter is as it was typed. */
export function periodInFull(period: string) {
  const quarter = quarterOf(period)
  return quarter ? `the ${quarter}` : period.trim() || 'this period'
}

/** Why the second plan pays someone less, in a line: what the plan's rule comes to, and the measure that
 * takes the most off their total. Their working on Compare has the rest. */
export function shortLossReason(
  person: PersonComparison,
  plans: Comparison['plans'],
  weights: readonly number[],
) {
  if (person.difference >= 0) return null
  const plan = plans[1]
  const rule = person.rules[1]
  // The total is in the row above, and without it the longest reasons still take one line.
  const sum =
    plan.type === 'scorecard' && rule.type === 'scorecard' && rule.belowMinimum
      ? `Below the minimum of ${figure(plan.minScore ?? 0)}, so ${money(person.payouts[1])}.`
      : `${paySum(person, plans, 1)}.`
  const [most] = shortfalls(person, weights)
  if (rule.type !== 'scorecard' || rule.atPlanCap || !most) return sum
  const { measure, value } = most
  return `${sum} Largest weighted shortfall: ${measure.name} (${figure(value)}, goal ${figure(measure.goal)}).`
}

const day = new Intl.DateTimeFormat('en-US', { dateStyle: 'long' })

export const summaryCopy = {
  title: 'Summary',
  print: 'Print',
  hint: 'This is how it prints. Printing from the Compare screen prints it too.',
  team: 'Team',
  period: 'Period',
  /** The period by itself, in its box. */
  periodBox: (period: string) => {
    const quarter = quarterOf(period)
    if (quarter) return `${quarter[0].toUpperCase()}${quarter.slice(1)}`
    return period.trim() || 'Not entered'
  },
  printed: `Printed with ${appName}`,
  day: (date: Date) => day.format(date),
  whatIf: 'What-if weights.',
  whatIfText: 'They were tried out on the Compare screen and aren’t the team’s own.',
  measures: 'Measures',
  measure: 'Measure',
  weight: 'Weight',
  whatIfWeight: 'What-if weight',
  baseline: 'Baseline',
  goal: 'Goal',
  cap: 'Cap',
  plans: 'Plans',
}
