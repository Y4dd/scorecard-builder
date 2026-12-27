import type { Comparison, PersonComparison } from '../logic/compare.ts'
import { appName } from './app.ts'
import { day, figure, list, money, quarterOf } from './compare.ts'
import type { Part } from './leftovers.ts'
import { largestShortfall, paySum } from './working.ts'

// The words that only the Summary has. It is read on paper, later, by people who may not know the tool, so
// it names the period in full and has no word that needs a click to be explained.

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
  const shortfall = largestShortfall(person, weights)
  return rule.type === 'scorecard' && !rule.atPlanCap && shortfall ? `${sum} ${shortfall}` : sum
}

export const summaryCopy = {
  title: 'Summary',
  print: 'Print',
  hint: 'This is how it prints. Printing from Compare or Scores prints it too.',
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
  /** Before the sentence in team.ts. */
  stale: 'Not up to date.',
  whatIf: 'What-if weights.',
  whatIfText: 'They were tried out on the Compare screen and aren’t the team’s own.',
  /** What is still the sample's, as in the line above the screens (leftovers.ts), in words for paper. */
  notOwn: 'Not the team’s own yet:',
  notOwnText: (parts: readonly Part[]) => {
    // The people can be real by now, with results that aren't.
    const what = parts.map(({ screen, text }) =>
      screen === 'people'
        ? `the ${text.startsWith('1 ') ? 'name' : 'names'} or results of ${text}`
        : text,
    )
    return `${list.format(what)}, from this tool’s invented sample.`
  },
  measures: 'Measures',
  measure: 'Measure',
  weight: 'Weight',
  whatIfWeight: 'What-if weight',
  baseline: 'Baseline',
  goal: 'Goal',
  cap: 'Cap',
  plans: 'Plans',
  /** For whoever gets only the paper. The Measures screen says the same. */
  totalScore:
    'The total score adds up the scores (0 at the baseline, 100 at the goal), each times its weight.',
}
