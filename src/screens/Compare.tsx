import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import { Apply } from '../components/Apply.tsx'
import { LeftOut } from '../components/LeftOut.tsx'
import { OneLine } from '../components/OneLine.tsx'
import { PayoutChart } from '../components/PayoutChart.tsx'
import { PersonRows } from '../components/PersonRows.tsx'
import { Swatch } from '../components/Swatch.tsx'
import { Explained, Explanations, Term } from '../components/Term.tsx'
import { Weights } from '../components/Weights.tsx'
import { change, compareCopy, largestLossReason, money, volumeWarning } from '../copy/compare.ts'
import { workingCopy } from '../copy/working.ts'
import { biggestChange, compare } from '../logic/compare.ts'
import type { Weighting } from '../logic/weights.ts'
import type { Scenario } from '../types.ts'
import type { TeamProps } from './props.ts'

interface Moves {
  /** The scenario's own measures and weights, as text. */
  from: string
  weighting: Weighting
  /**
   * The weights the list is sorted by. They lag behind while a slider moves, so that people keep their
   * places until it is let go.
   */
  sortedBy: Weighting
}

function startAt(from: string, weights: number[]): Moves {
  const weighting = { weights }
  return { from, weighting, sortedBy: weighting }
}

export function Compare({
  scenario,
  own,
  namesHidden,
  onHideNames,
}: {
  /** The sample, or an own team's last version without problems. */
  scenario: Scenario
  /**
   * Only with an own team. While `problems` isn't empty, the team on the other screens has changes that
   * `scenario` doesn't, and a change to `scenario` would drop them.
   */
  own?: Pick<TeamProps, 'problems' | 'onChange'>
  /** Kept outside, so names stay hidden on the way between the sample and an own team. */
  namesHidden: boolean
  onHideNames: (hidden: boolean) => void
}) {
  const start = scenario.measures.map((measure) => measure.weightTenths)
  // The sliders' moves belong to the weights they started from. When those change, on another screen or
  // in another tab, the sliders start again, and the rest of the screen stays as it is.
  const from = JSON.stringify(scenario.measures.map(({ id, weightTenths }) => [id, weightTenths]))
  const [kept, setMoves] = useState<Moves>(() => startAt(from, start))
  const moves = kept.from === from ? kept : startAt(from, start)
  // Forgets the old moves, or they would come back with the old weights.
  if (moves !== kept) setMoves(moves)
  const { weighting, sortedBy } = moves

  // Replaced before anything is worked out, so nothing below can show a hidden name.
  const performers = scenario.performers.map((performer, i) => ({
    ...performer,
    name: namesHidden ? compareCopy.numbered(i + 1) : performer.name,
  }))
  const shown = { ...scenario, performers }
  const comparison = compare(shown, weighting.weights)
  const { plans, costs, atGoalCosts, maxCosts, counts, largestGains, largestLosses } = comparison
  const reason = largestLossReason(largestLosses, plans)
  const order = compare(shown, sortedBy.weights).people.map(({ performer }) => performer.id)
  const place = (id: string) => order.indexOf(id)
  const people = comparison.people.toSorted((a, b) => place(a.performer.id) - place(b.performer.id))
  const volumePlans = plans.filter((_, i) => comparison.volumeOnly[i]).map((plan) => plan.name)

  const period = compareCopy.period(scenario, !own)
  // The panel stays in view while the page scrolls, and where to stop it depends on how high it is.
  const panel = useRef<HTMLElement>(null)
  const nobody = people.length === 0
  const held = sortedBy !== weighting
  useLayoutEffect(() => {
    const section = panel.current
    // Not while a slider moves: a line under the sliders can wrap then, and the panel would stop higher.
    if (!section || held) return
    const size = new ResizeObserver(() =>
      section.style.setProperty('--height', `${section.offsetHeight}px`),
    )
    size.observe(section)
    return () => size.disconnect()
  }, [nobody, held])

  const notice = (
    <p class="notice" role="note">
      {compareCopy.notice}
    </p>
  )
  const hideNames = (
    <label class="hide-names screen-only">
      <input
        type="checkbox"
        // Firefox would otherwise bring the last choice back on a reload, without its effect.
        autocomplete="off"
        checked={namesHidden}
        onChange={(event) => onHideNames(event.currentTarget.checked)}
      />
      {compareCopy.hideNames}
    </label>
  )
  if (nobody) {
    return (
      <>
        <section class="nobody">
          <h2>{scenario.name}</h2>
          <LeftOut {...comparison} />
        </section>
        {comparison.leftOut.length > 0 && hideNames}
        {notice}
      </>
    )
  }
  return (
    <>
      <section class={own ? 'result own' : 'result'}>
        <h2>
          {scenario.name}
          {!own && <span class="hint">{compareCopy.invented}</span>}
        </h2>
        <p class="lead">{compareCopy.lead(plans, scenario, period)}</p>
        <ul>
          <li>
            <strong>{compareCopy.gain(counts.gain)}</strong>
            <OneLine
              words={largestGains.length > 0 ? compareCopy.largestGain(largestGains) : undefined}
            />
          </li>
          <li class="same">{compareCopy.same(counts.same)}</li>
          <li>
            <strong>{compareCopy.lose(counts.lose)}</strong>
            <OneLine
              words={largestLosses.length > 0 ? compareCopy.largestLoss(largestLosses) : undefined}
            />
            {/* On paper, how many get the same stands at the end of this line. */}
            <p class="why" data-same={compareCopy.same(counts.same)}>
              <span>{reason && <Explained words={reason} />}</span>
            </p>
          </li>
        </ul>
      </section>

      <div class="money">
        <table
          class="costs"
          aria-label={compareCopy.cost}
          style={{ '--widest': money(comparison.mostCostCents).length }}
        >
          <thead>
            <tr>
              <th scope="col">{compareCopy.cost}</th>
              <th scope="col">{compareCopy.replay(period)}</th>
              <th scope="col">
                <Explained words={compareCopy.atGoal} />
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
        {comparison.leftOut.length > 0 && <LeftOut {...comparison} />}
      </div>

      {notice}

      {hideNames}

      <PayoutChart scenario={shown} period={period} {...comparison} people={people} />

      <section class="weights" ref={panel}>
        <Weights
          // Started again when names are hidden or shown, so its last message doesn't keep one, and isn't
          // read out again with the other. And with new weights to start from, so no move under way goes on.
          key={`${namesHidden} ${from}`}
          measures={scenario.measures}
          weighting={weighting}
          comparison={comparison}
          biggest={biggestChange(compare(shown, start), comparison)}
          onMove={(next, letGo) =>
            // A move can end after the weights it started from are gone, and then it no longer counts.
            setMoves((now) =>
              now.from === from
                ? { from, weighting: next, sortedBy: letGo ? next : now.sortedBy }
                : now,
            )
          }
        />
        {own && scenario.measures.length > 1 && (
          <Apply
            moved={weighting.weights.some((units, i) => units !== start[i])}
            blocked={own.problems.length > 0}
            onApply={() =>
              own.onChange({
                ...scenario,
                measures: scenario.measures.map((measure, i) => ({
                  ...measure,
                  weightTenths: weighting.weights[i],
                })),
              })
            }
          />
        )}
      </section>

      {/* Below the sliders, because it can come and go as they move, and would push them around. */}
      {volumePlans.length > 0 && (
        <p class="volume">
          {volumeWarning(volumePlans)}{' '}
          <a href={compareCopy.volumeSource}>{compareCopy.volumeStudy}</a>
        </p>
      )}

      <div class="scrolls">
        <table class={held ? 'payouts held' : 'payouts'}>
          <caption>
            {compareCopy.table(period)}
            <span class="hint">
              {workingCopy.hint} <span aria-hidden="true">{compareCopy.swatches}</span>
            </span>
          </caption>
          <thead>
            <tr>
              <th scope="col">{compareCopy.person}</th>
              <th scope="col">
                <Term id="totalScore">{compareCopy.total}</Term>
              </th>
              {plans.map((plan, i) => (
                <th scope="col" key={plan.id}>
                  <Swatch plan={i as 0 | 1} />
                  {plan.name}
                </th>
              ))}
              <th scope="col">{compareCopy.difference}</th>
            </tr>
          </thead>
          {people.map((person) => (
            <PersonRows
              key={person.performer.id}
              person={person}
              plans={plans}
              weights={weighting.weights}
            />
          ))}
          <tfoot>
            <tr>
              <th scope="row">{compareCopy.cost}</th>
              <td />
              <td>{money(costs[0])}</td>
              <td>{money(costs[1])}</td>
              <td>
                {change(costs[1] - costs[0])}
                <Swatch plan={undefined} />
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p class="hint marks">{compareCopy.marks}</p>
      <Explanations />
    </>
  )
}
