import { compareCopy, money } from '../copy/compare.ts'
import { plain } from '../copy/terms.ts'
import type { Comparison } from '../logic/compare.ts'
import { Swatch } from './Swatch.tsx'
import { Explained } from './Term.tsx'

/** What both plans cost: if the period repeated, if everyone is at every goal, and at most. */
export function Costs({
  comparison: { plans, costs, atGoalCosts, maxCosts, mostCostCents },
  period,
  onPaper = false,
}: {
  comparison: Comparison
  period: string
  /** Nothing to open: a term is a word like the others. */
  onPaper?: boolean
}) {
  return (
    <table
      class="costs"
      aria-label={compareCopy.cost}
      style={{ '--widest': money(mostCostCents).length }}
    >
      <thead>
        <tr>
          <th scope="col">{compareCopy.cost}</th>
          <th scope="col">{compareCopy.replay(period)}</th>
          <th scope="col">
            {onPaper ? plain(compareCopy.atGoal) : <Explained words={compareCopy.atGoal} />}
          </th>
          <th scope="col">{compareCopy.atMost}</th>
        </tr>
      </thead>
      <tbody>
        {plans.map((plan, i) => (
          <tr key={plan.id}>
            <th scope="row">
              <Swatch plan={i as 0 | 1} />
              {plan.name}
            </th>
            {[costs[i], atGoalCosts[i], maxCosts[i]].map((cents, column) => (
              <td key={column}>{cents === null ? compareCopy.noRule : money(cents)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
