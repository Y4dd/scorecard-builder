import type { Ref } from 'preact'
import { useEffect, useRef } from 'preact/hooks'
import { Costs } from '../components/Costs.tsx'
import { HideNames, type NamesHidden } from '../components/HideNames.tsx'
import { LeftOut } from '../components/LeftOut.tsx'
import { Swatch } from '../components/Swatch.tsx'
import {
  change,
  compareCopy,
  figure,
  money,
  type NamedLine,
  periodInFull,
  planRule,
  score,
  volumeWarning,
  weight,
} from '../copy/compare.ts'
import type { Part } from '../copy/leftovers.ts'
import { shortLossReason, summaryCopy } from '../copy/summary.ts'
import { teamCopy } from '../copy/team.ts'
import { plain } from '../copy/terms.ts'
import { compare } from '../logic/compare.ts'
import type { Scenario } from '../types.ts'
import type { SliderMoves } from './moves.ts'
import './summary.css'

/** An amount never parts from its sign at the end of a line. */
function Largest({ words: [label, who, amount] }: { words: NamedLine }) {
  return (
    <>
      {label}
      {who}
      <span class="whole">{amount}</span>
    </>
  )
}

/**
 * The one page to take to a meeting, and the only one that prints from a screen that shows and doesn't
 * edit. Behind those screens it is there for paper only.
 */
export function Summary({
  heading,
  scenario,
  sample,
  stale,
  leftover,
  moves: { weighting, moved },
  names,
  open,
}: {
  heading: Ref<HTMLHeadingElement>
  /** With names hidden, it has none. */
  scenario: Scenario
  sample: boolean
  /** The team has changes that `scenario` doesn't. */
  stale: boolean
  /** What in an own team is still the sample's. */
  leftover: readonly Part[]
  moves: SliderMoves
  names: NamesHidden
  /** It is the open screen, not only there for paper. */
  open: boolean
}) {
  const today = useRef<HTMLElement>(null)
  // The page can stay open for days before it is printed. Written at once, because a redraw waits until the
  // button's `print()` is over.
  useEffect(() => {
    const now = () => {
      const text = today.current?.firstChild
      if (text) text.nodeValue = summaryCopy.day(new Date())
    }
    addEventListener('beforeprint', now)
    return () => removeEventListener('beforeprint', now)
  }, [])

  const { weights } = weighting
  const comparison = compare(scenario, weights)
  const { plans, people, leftOut, costs, counts, largestGains, largestLosses } = comparison
  const period = periodInFull(scenario.period)
  // The first sentence counts the measures that have a weight, here the ones in the table under it.
  const measures = scenario.measures.map((one, i) => ({ ...one, weightTenths: weights[i] }))
  const weighed = { ...scenario, measures }
  const volumePlans = plans.filter((_, i) => comparison.volumeOnly[i]).map((plan) => plan.name)
  return (
    <>
      {open && (
        <div class="toolbar screen-only">
          <h2 ref={heading} tabIndex={-1}>
            {summaryCopy.title}
          </h2>
          <button type="button" onClick={() => print()}>
            {summaryCopy.print}
          </button>
          <HideNames {...names} />
          <p class="hint">{summaryCopy.hint}</p>
        </div>
      )}
      <article class="sheet">
        {/* A grid of its own: Firefox can't take a table in one over pages. */}
        <div class="front">
          <dl class="about">
            <div>
              <dt>{summaryCopy.team}</dt>
              <dd>
                {scenario.name}
                {sample && compareCopy.invented}
              </dd>
            </div>
            <div>
              <dt>{summaryCopy.period}</dt>
              <dd>{summaryCopy.periodBox(scenario.period)}</dd>
            </div>
            <div>
              <dt>{summaryCopy.printed}</dt>
              <dd ref={today}>{summaryCopy.day(new Date())}</dd>
            </div>
          </dl>

          {leftover.length > 0 && (
            <p class="not-own">
              <strong>{summaryCopy.notOwn}</strong> {summaryCopy.notOwnText(leftover)}
            </p>
          )}
          {stale && (
            <p class="stale">
              <strong>{summaryCopy.stale}</strong> {teamCopy.stale}
            </p>
          )}
          {moved && (
            <p class="what-if">
              <strong>{summaryCopy.whatIf}</strong> {summaryCopy.whatIfText}
            </p>
          )}

          {people.length > 0 && (
            <>
              <section class="outcome">
                <p>{compareCopy.lead(plans, weighed, period)}</p>
                <ul>
                  <li>
                    <strong>{compareCopy.gain(counts.gain)}</strong>
                    {largestGains.length > 0 && (
                      <Largest words={compareCopy.largestGain(largestGains)} />
                    )}
                  </li>
                  <li>
                    <strong>{compareCopy.lose(counts.lose)}</strong>
                    {largestLosses.length > 0 && (
                      <Largest words={compareCopy.largestLoss(largestLosses)} />
                    )}
                  </li>
                  <li>{compareCopy.same(counts.same)}</li>
                </ul>
              </section>
              <div class="scrolls costs-beside">
                <Costs comparison={comparison} period={period} onPaper />
              </div>
            </>
          )}
          {leftOut.length + Number(people.length === 0) > 0 && (
            <LeftOut {...comparison} stale={stale} />
          )}

          <div class="scrolls basis">
            <table>
              <caption>{summaryCopy.measures}</caption>
              <thead>
                <tr>
                  <th scope="col">{summaryCopy.measure}</th>
                  <th scope="col">{summaryCopy.baseline}</th>
                  <th scope="col">{summaryCopy.goal}</th>
                  <th scope="col">{summaryCopy.cap}</th>
                  <th scope="col">{moved ? summaryCopy.whatIfWeight : summaryCopy.weight}</th>
                </tr>
              </thead>
              <tbody>
                {scenario.measures.map(({ id, name, baseline, goal, cap }, i) => (
                  <tr key={id}>
                    <th scope="row">{name}</th>
                    <td>{figure(baseline)}</td>
                    <td>{figure(goal)}</td>
                    <td>{figure(cap)}</td>
                    <td>{weight(weights[i])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <section class="rules">
            <h3>{summaryCopy.plans}</h3>
            {plans.map((plan, i) => (
              <p key={plan.id} class="rule">
                <Swatch plan={i as 0 | 1} />
                {plain(planRule(plan, scenario))}
              </p>
            ))}
            <p>{summaryCopy.totalScore}</p>
          </section>
          {volumePlans.length > 0 && (
            <p class="volume-note">
              {volumeWarning(volumePlans)}{' '}
              <a href={compareCopy.volumeSource}>{compareCopy.volumeStudy}</a>
            </p>
          )}
        </div>
        {people.length > 0 && (
          <div class="scrolls paid">
            <table class="pay">
              <caption>{compareCopy.table(period)}</caption>
              <thead>
                <tr>
                  <th scope="col">{compareCopy.person}</th>
                  <th scope="col">{compareCopy.total}</th>
                  {plans.map((plan, i) => (
                    <th scope="col" key={plan.id}>
                      <Swatch plan={i as 0 | 1} />
                      {plan.name}
                    </th>
                  ))}
                  <th scope="col">{compareCopy.difference}</th>
                </tr>
              </thead>
              {people.map((person) => {
                const { performer, total, payouts, difference } = person
                const reason = shortLossReason(person, plans, weights)
                return (
                  <tbody
                    key={performer.id}
                    class={['loss', 'same', 'gain'][Math.sign(difference) + 1]}
                  >
                    <tr>
                      <th scope="row">{performer.name}</th>
                      <td>{score(total)}</td>
                      <td>{money(payouts[0])}</td>
                      <td>{money(payouts[1])}</td>
                      <td>{change(difference)}</td>
                    </tr>
                    {reason && (
                      <tr class="mark">
                        <td colSpan={5}>
                          <p>{reason}</p>
                        </td>
                      </tr>
                    )}
                  </tbody>
                )
              })}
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
          </div>
        )}
        <p class="notice" role="note">
          {compareCopy.notice}
        </p>
      </article>
    </>
  )
}
