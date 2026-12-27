import { compareCopy } from '../copy/compare.ts'
import { lossReason, paySum, resultLine, scoreSum, totalSum, workingCopy } from '../copy/working.ts'
import type { PersonComparison } from '../logic/compare.ts'
import type { Plan } from '../types.ts'
import type { PersonRowsProps } from './PersonRows.tsx'
import { Swatch } from './Swatch.tsx'
import { Explained } from './Term.tsx'

/** Someone with a total whom the plans aren't compared for, and the plans that lack an amount for them. */
type Unpaid = Pick<PersonComparison, 'scores' | 'total'> & { unpaid: readonly Plan[] }

/** The steps behind one person's payouts, and the reason for a loss, as a row under theirs. */
export function Working({
  person,
  plans,
  weights,
  id,
  columns,
  stale,
}: Omit<PersonRowsProps, 'person'> & {
  person: PersonComparison | Unpaid
  id: string
  /** How many the table has. */
  columns: number
  /** The team has changes that can't be saved, so these figures lack them. */
  stale?: boolean
}) {
  const reason = 'unpaid' in person ? null : lossReason(person, plans, weights)
  return (
    <tr class="working" id={id}>
      <td colSpan={columns}>
        <div>
          {reason && (
            <p class="reason">
              <strong>{reason.heading}</strong>
              {reason.text}
            </p>
          )}
          <ol>
            <li>
              <strong>
                <Explained words={workingCopy.scoreStep} />
              </strong>
              {person.scores.map((result) => (
                <p key={result.measure.id} class="sum">
                  <span>{resultLine(result)}</span>
                  <span>{scoreSum(result)}</span>
                </p>
              ))}
            </li>
            <li>
              <strong>{workingCopy.totalStep}</strong>
              <p>{totalSum(person, weights)}</p>
            </li>
            <li>
              <strong>{workingCopy.payStep}</strong>
              {'unpaid' in person ? (
                <p>
                  {stale && `${compareCopy.outdated} `}
                  {workingCopy.unpaid(person.unpaid)}
                </p>
              ) : (
                ([0, 1] as const).map((i) => (
                  <p key={plans[i].id} class="sum">
                    <span>
                      <Swatch plan={i} />
                      {plans[i].name}
                    </span>
                    <span>{paySum(person, plans, i)}</span>
                  </p>
                ))
              )}
            </li>
          </ol>
          <p class="hint">{workingCopy.rounding}</p>
        </div>
      </td>
    </tr>
  )
}
