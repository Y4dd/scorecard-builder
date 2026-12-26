import { change, compareCopy, planRule, shortMoney } from '../copy/compare.ts'
import type { Comparison } from '../logic/compare.ts'
import type { Scenario } from '../types.ts'
import { Swatch } from './Swatch.tsx'
import { Explained } from './Term.tsx'

const ROW = 28
const BAR = 10
const TOP = 20
// Positions across are percentages, so the chart fits any width while its text keeps its size.
const LEFT = 30
const WIDTH = 46
const across = (share: number) => `${LEFT + WIDTH * share}%`

/** A payout of nothing has no bar, so it is written instead: the words, and how far down the row. */
function zeros(payouts: readonly number[]): [label: string, y: number][] {
  if (payouts.every((cents) => cents === 0)) return [[compareCopy.nothing, 19]]
  return payouts.flatMap((cents, i) =>
    cents === 0 ? [[shortMoney(cents), i === 0 ? 12 : 27]] : [],
  )
}

/** Two bars per person, in the order given. The table holds the same figures for screen readers. */
// shortcut: a name longer than about 14 letters runs into the bars on a phone, wrap or shorten it once
// people can be entered (P2)
export function PayoutChart({
  scenario,
  period,
  plans,
  people,
  mostCents,
}: Comparison & { scenario: Scenario; period: string }) {
  const bottom = TOP + people.length * ROW
  // shortcut: the scale is cut in thirds, which is round for the sample's $600; pick round steps in P2
  const ticks = [0, 1 / 3, 2 / 3, 1]
  return (
    <figure>
      <figcaption>
        <h3>{compareCopy.chart(period)}</h3>
        {plans.map((plan, i) => (
          <p key={plan.id} class="rule">
            <Swatch plan={i as 0 | 1} />
            <Explained words={planRule(plan, scenario)} />
          </p>
        ))}
      </figcaption>
      <svg
        class="chart"
        width="100%"
        height={bottom + 20}
        role="img"
        aria-label={compareCopy.chart(period)}
      >
        <text class="difference" x="100%" y={11}>
          {compareCopy.difference}
        </text>
        {ticks.map((share) => (
          <g key={share}>
            <line class="grid" x1={across(share)} x2={across(share)} y1={TOP} y2={bottom} />
            <text class="tick" x={across(share)} y={bottom + 15}>
              {shortMoney(share * mostCents)}
            </text>
          </g>
        ))}
        {people.map(({ performer, payouts, difference }, row) => (
          <g key={performer.id} class="person">
            <text x={0} y={TOP + row * ROW + 19}>
              {performer.name}
            </text>
            {payouts.map((cents, i) => (
              <rect
                key={plans[i].id}
                class={`bar-${i}`}
                x={across(0)}
                y={TOP + row * ROW + 4 + i * (BAR + 2)}
                width={`${(WIDTH * cents) / (mostCents || 1)}%`}
                height={BAR}
              />
            ))}
            {zeros(payouts).map(([label, y]) => (
              <text key={y} class="zero" x={across(0)} dx={4} y={TOP + row * ROW + y}>
                {label}
              </text>
            ))}
            <text class="difference" x="100%" y={TOP + row * ROW + 19}>
              {change(difference)}
            </text>
          </g>
        ))}
      </svg>
    </figure>
  )
}
