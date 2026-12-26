import { lossReason, paySum, resultLine, scoreSum, totalSum, workingCopy } from '../copy/working.ts'
import type { PersonRowsProps } from './PersonRows.tsx'
import { Swatch } from './Swatch.tsx'
import { Term } from './Term.tsx'

/** The steps behind one person's payouts, and the reason for a loss, as a row under theirs. */
export function Working({ person, plans, weights, id }: PersonRowsProps & { id: string }) {
  const reason = lossReason(person, plans, weights)
  const [before, baseline, after] = workingCopy.scoreStep
  return (
    <tr class="working screen-only" id={id}>
      <td colSpan={5}>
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
                {before}
                <Term id="baseline">{baseline}</Term>
                {after}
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
              {([0, 1] as const).map((i) => (
                <p key={plans[i].id} class="sum">
                  <span>
                    <Swatch plan={i} />
                    {plans[i].name}
                  </span>
                  <span>{paySum(person, plans, i)}</span>
                </p>
              ))}
            </li>
          </ol>
          <p class="hint">{workingCopy.rounding}</p>
        </div>
      </td>
    </tr>
  )
}
