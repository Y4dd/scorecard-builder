import { useState } from 'preact/hooks'
import { PayoutChart } from '../components/PayoutChart.tsx'
import { change, compareCopy, money, score, weight } from '../copy/compare.ts'
import { compare } from '../logic/compare.ts'
import { FULL_WEIGHT, moveWeight, type Weighting } from '../logic/weights.ts'
import type { Scenario } from '../types.ts'

export function Compare({ scenario }: { scenario: Scenario }) {
  const [weighting, setWeighting] = useState<Weighting>({
    weights: scenario.measures.map((measure) => measure.weightTenths),
  })
  const comparison = compare(scenario, weighting.weights)
  const { plans, people, costs } = comparison

  // shortcut: always says the figures are invented, show that only for the sample once a team can be
  // entered (P2)
  return (
    <>
      <h2>{scenario.name}</h2>
      <p>{compareCopy.invented}</p>
      <p class="notice" role="note">
        {compareCopy.notice}
      </p>

      <section class="weights">
        <h3>{compareCopy.weights}</h3>
        <p class="screen-only">{compareCopy.weightsHint}</p>
        {scenario.measures.map(({ id, name }, i) => (
          <div class="weight" key={id}>
            <label for={`weight-${id}`}>{name}</label>
            <input
              id={`weight-${id}`}
              class="screen-only"
              type="range"
              min={0}
              max={FULL_WEIGHT}
              step={1}
              value={weighting.weights[i]}
              aria-valuetext={weight(weighting.weights[i])}
              onInput={(event) => {
                const units = event.currentTarget.valueAsNumber
                setWeighting((current) => moveWeight(current, i, units))
              }}
            />
            <span>{weight(weighting.weights[i])}</span>
          </div>
        ))}
      </section>

      <PayoutChart {...comparison} />

      <table>
        <caption>{compareCopy.table}</caption>
        <thead>
          <tr>
            <th scope="col">{compareCopy.person}</th>
            <th scope="col">{compareCopy.total}</th>
            <th scope="col">{plans[0].name}</th>
            <th scope="col">{plans[1].name}</th>
            <th scope="col">{compareCopy.difference}</th>
          </tr>
        </thead>
        <tbody>
          {people.map(({ performer, total, payouts, difference }) => (
            <tr key={performer.id}>
              <th scope="row">{performer.name}</th>
              <td>{score(total)}</td>
              <td>{money(payouts[0])}</td>
              <td>{money(payouts[1])}</td>
              <td>{change(difference)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">{compareCopy.cost}</th>
            <td />
            <td>{money(costs[0])}</td>
            <td>{money(costs[1])}</td>
            <td>{change(costs[1] - costs[0])}</td>
          </tr>
        </tfoot>
      </table>
    </>
  )
}
