import { useState } from 'preact/hooks'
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

export function Compare({ scenario }: { scenario: Scenario }) {
  const start = scenario.measures.map((measure) => measure.weightTenths)
  const [weighting, setWeighting] = useState<Weighting>({ weights: start })
  // The weights the list is sorted by. They lag behind while a slider moves, so that people keep their
  // places until it is let go.
  const [sortedBy, setSortedBy] = useState(weighting)
  const [namesHidden, setNamesHidden] = useState(false)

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

  // shortcut: always speaks of the sample, tell it from a team's own once one can be entered (P2)
  const period = compareCopy.period(scenario, true)
  // shortcut: doesn't list the people left out, since the sample has none, say who and why in P2
  return (
    <>
      <section class="result">
        <h2>
          {scenario.name}
          <span class="hint">{compareCopy.invented}</span>
        </h2>
        <p class="lead">{compareCopy.lead(plans, scenario, period)}</p>
        <ul>
          <li>
            <strong>{compareCopy.gain(counts.gain)}</strong>
            {largestGains.length > 0 && compareCopy.largestGain(largestGains)}
          </li>
          <li class="same">{compareCopy.same(counts.same)}</li>
          <li>
            <strong>{compareCopy.lose(counts.lose)}</strong>
            {largestLosses.length > 0 && compareCopy.largestLoss(largestLosses)}
            {reason && (
              <p>
                <Explained words={reason} />
              </p>
            )}
          </li>
        </ul>
      </section>

      <table class="costs" aria-label={compareCopy.cost}>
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

      <p class="notice" role="note">
        {compareCopy.notice}
      </p>

      <label class="hide-names screen-only">
        <input
          type="checkbox"
          // Firefox would otherwise bring the last choice back on a reload, without its effect.
          autocomplete="off"
          checked={namesHidden}
          onChange={(event) => setNamesHidden(event.currentTarget.checked)}
        />
        {compareCopy.hideNames}
      </label>

      <PayoutChart scenario={shown} period={period} {...comparison} people={people} />

      <Weights
        // Started again when names are hidden or shown, so its last message doesn't keep one, and isn't
        // read out again with the other.
        key={String(namesHidden)}
        measures={scenario.measures}
        weighting={weighting}
        comparison={comparison}
        biggest={biggestChange(compare(shown, start), comparison)}
        onMove={(next, letGo) => {
          setWeighting(next)
          if (letGo) setSortedBy(next)
        }}
      />

      {/* Below the sliders, because it can come and go as they move, and would push them around. */}
      {volumePlans.length > 0 && (
        <p class="volume">
          {volumeWarning(volumePlans)}{' '}
          <a href={compareCopy.volumeSource}>{compareCopy.volumeStudy}</a>
        </p>
      )}

      <div class="scrolls">
        <table class={sortedBy === weighting ? 'payouts' : 'payouts held'}>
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
