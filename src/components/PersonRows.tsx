import { change, highScoreMark, money, nearMissMark, score } from '../copy/compare.ts'
import type { Comparison, PersonComparison } from '../logic/compare.ts'
import { Swatch } from './Swatch.tsx'
import { Working } from './Working.tsx'

/** By the sign of a person's difference: the rows' class, and the plan that pays them more. */
const groups = [
  { name: 'loss', plan: 0 },
  { name: 'same', plan: undefined },
  { name: 'gain', plan: 1 },
] as const

export interface PersonRowsProps {
  person: PersonComparison
  plans: Comparison['plans']
  /** The weights in use, in the order of `person.scores`. */
  weights: readonly number[]
}

/** One person in the payout table: their figures, what stands out about them, and the working. */
export function PersonRows(props: PersonRowsProps) {
  const { person, plans } = props
  const { performer, total, payouts, difference, nearMisses, highScorerWhoLoses } = person
  const group = groups[Math.sign(difference) + 1]
  const marks = nearMisses.map((miss) => nearMissMark(miss, person, plans))
  if (highScorerWhoLoses) marks.push(highScoreMark(person, plans))
  return (
    <tbody class={group.name}>
      <tr>
        <th scope="row">{performer.name}</th>
        <td>{score(total)}</td>
        <td>{money(payouts[0])}</td>
        <td>{money(payouts[1])}</td>
        <td>
          {change(difference)}
          <Swatch plan={group.plan} />
        </td>
      </tr>
      {marks.map((mark) => (
        <tr key={mark} class="mark">
          <td colSpan={5}>
            <p>{mark}</p>
          </td>
        </tr>
      ))}
      <Working {...props} />
    </tbody>
  )
}
