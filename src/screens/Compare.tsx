import { useLayoutEffect, useRef } from 'preact/hooks'
import { Apply } from '../components/Apply.tsx'
import { Costs } from '../components/Costs.tsx'
import { HideNames, type NamesHidden } from '../components/HideNames.tsx'
import { LeftOut } from '../components/LeftOut.tsx'
import { OneLine } from '../components/OneLine.tsx'
import { PayoutChart } from '../components/PayoutChart.tsx'
import { PersonRows } from '../components/PersonRows.tsx'
import { Swatch } from '../components/Swatch.tsx'
import { Explained, Term } from '../components/Term.tsx'
import { Weights } from '../components/Weights.tsx'
import { change, compareCopy, largestLossReason, money, volumeWarning } from '../copy/compare.ts'
import { workingCopy } from '../copy/working.ts'
import { biggestChange, compare } from '../logic/compare.ts'
import type { Scenario } from '../types.ts'
import type { SliderMoves } from './moves.ts'
import { useWide } from './wide.ts'

export function Compare({
  scenario,
  own,
  moves: { from, start, weighting, sortedBy, moved, onMove },
  names,
}: {
  /** The sample, or an own team's last version without problems. With names hidden, it has none. */
  scenario: Scenario
  /** Only with an own team, whose weights the sliders can become. */
  own?: {
    /** The team on the other screens has changes that `scenario` doesn't, and applying would drop them. */
    blocked: boolean
    onApply: (weights: readonly number[]) => void
  }
  moves: SliderMoves
  names: NamesHidden
}) {
  const comparison = compare(scenario, weighting.weights)
  const { plans, costs, counts, largestGains, largestLosses } = comparison
  const reason = largestLossReason(largestLosses, plans)
  const order = compare(scenario, sortedBy.weights).people.map(({ performer }) => performer.id)
  const place = (id: string) => order.indexOf(id)
  const people = comparison.people.toSorted((a, b) => place(a.performer.id) - place(b.performer.id))
  const volumePlans = plans.filter((_, i) => comparison.volumeOnly[i]).map((plan) => plan.name)

  const period = compareCopy.period(scenario, !own)
  // The panel stays in view while the page scrolls. Where it stops depends on its height and the page's.
  const panel = useRef<HTMLElement>(null)
  const nobody = people.length === 0
  const held = sortedBy !== weighting
  const wide = useWide()
  useLayoutEffect(() => {
    const section = panel.current
    const page = section?.parentElement
    // Not while a slider moves: a line can come or go then, under the sliders or in the table, and the panel
    // would stop somewhere else.
    if (!page || held) return
    const size = new ResizeObserver(() => {
      page.style.setProperty('--panel-height', `${section.getBoundingClientRect().height}px`)
      page.style.setProperty('--page-height', `${page.getBoundingClientRect().height}px`)
    })
    size.observe(section)
    size.observe(page)
    return () => size.disconnect()
  }, [nobody, held])

  // Who is open and in the window stays where they are when the list sorts again, and the page scrolls
  // instead, as far as the sliders keep their place beside the list.
  const table = useRef<HTMLTableElement>(null)
  const reading = useRef<{ person: Element; top: number; sliders: number } | null>(null)
  const topOf = (el: Element) => el.getBoundingClientRect().top
  function keepInPlace() {
    reading.current = null
    const person = [...(table.current?.tBodies ?? [])].find((one) => {
      const { top, bottom } = one.getBoundingClientRect()
      return one.querySelector('.working') && bottom > 0 && top < window.innerHeight
    })
    if (!person || !panel.current) return
    reading.current = { person, top: topOf(person), sliders: topOf(panel.current) }
  }
  useLayoutEffect(() => {
    if (!reading.current || !panel.current) return
    const { person, top, sliders } = reading.current
    reading.current = null
    const page = window.scrollY
    window.scrollBy(0, topOf(person) - top)
    // Too far up, and they came down with the page: back to where they hold.
    window.scrollBy(0, topOf(panel.current) - sliders)
    // They didn't hold before either, at the top of the page or in one column.
    if (Math.abs(topOf(panel.current) - sliders) >= 1) window.scrollTo(0, page)
  }, [sortedBy])

  // An own team's name is in its field, right above, so here it is only a heading for screen readers.
  const title = (
    <h2 class={own && 'unseen'}>
      {scenario.name}
      {!own && <span class="hint">{compareCopy.invented}</span>}
    </h2>
  )
  const notice = (
    <p class="notice" role="note">
      {compareCopy.notice}
    </p>
  )
  if (nobody) {
    return (
      <>
        <section class="nobody">
          {title}
          <LeftOut {...comparison} stale={own?.blocked} />
        </section>
        {comparison.leftOut.length > 0 && <HideNames {...names} />}
        {notice}
      </>
    )
  }
  // Above the chart where that is beside the result. In one column the chart comes first, and these come
  // after it in the code too, so that the keyboard and a screen reader meet them where they are seen.
  const around = (
    <>
      <div class="money">
        <Costs comparison={comparison} period={period} />
        {comparison.leftOut.length > 0 && <LeftOut {...comparison} stale={own?.blocked} />}
      </div>
      {notice}
    </>
  )
  return (
    <>
      <section class={own ? 'result own' : 'result'}>
        {title}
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
            <p class="why">{reason && <Explained words={reason} />}</p>
          </li>
        </ul>
      </section>

      <div class="beside">
        {wide && around}
        <HideNames {...names} />
        <PayoutChart scenario={scenario} {...comparison} people={people} />
      </div>

      <section class="weights" ref={panel}>
        <Weights
          // Started again when names are hidden or shown, so its last message doesn't keep one, and isn't
          // read out again with the other. And with new weights to start from, so no move under way goes on.
          key={`${names.hidden} ${from}`}
          measures={scenario.measures}
          weighting={weighting}
          comparison={comparison}
          biggest={biggestChange(compare(scenario, start), comparison)}
          onMove={(next, letGo) => {
            if (letGo) keepInPlace()
            onMove(next, letGo)
          }}
        />
        {own && scenario.measures.length > 1 && (
          <Apply
            moved={moved}
            blocked={own.blocked}
            onApply={() => own.onApply(weighting.weights)}
          />
        )}
      </section>

      <div class="after">
        {/* Below the sliders, because it can come and go as they move, and would push them around. */}
        {volumePlans.length > 0 && (
          <p class="volume">
            {volumeWarning(volumePlans)}{' '}
            <a href={compareCopy.volumeSource}>{compareCopy.volumeStudy}</a>
          </p>
        )}

        {!wide && around}

        <div class="scrolls">
          <table class={held ? 'payouts held' : 'payouts'} ref={table}>
            <caption>
              {compareCopy.table(period)}
              <span class="hint">
                {workingCopy.hint}{' '}
                <span class="about-squares" aria-hidden="true">
                  {compareCopy.swatches}
                </span>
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
      </div>
    </>
  )
}
