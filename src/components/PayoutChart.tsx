import { change, compareCopy, planRule, scaleMoney, shortMoney } from '../copy/compare.ts'
import type { Comparison } from '../logic/compare.ts'
import { scaleSteps } from '../logic/scale.ts'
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
export function PayoutChart({
  scenario,
  period,
  plans,
  people,
  mostCents,
}: Comparison & { scenario: Scenario; period: string }) {
  const bottom = TOP + people.length * ROW
  const steps = scaleSteps(mostCents)
  const end = steps[steps.length - 1] || 1 // nobody can be paid anything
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
        {steps.map((cents) => (
          <g key={cents}>
            <line
              class="grid"
              x1={across(cents / end)}
              x2={across(cents / end)}
              y1={TOP}
              y2={bottom}
            />
            <text class="tick" x={across(cents / end)} y={bottom + 15}>
              {scaleMoney(cents, mostCents)}
            </text>
          </g>
        ))}
        {people.map(({ performer, payouts, difference }, row) => (
          <g key={performer.id} class="person">
            {/* SVG text can't be cut short where the bars begin. */}
            <foreignObject x={0} y={TOP + row * ROW} width={`${LEFT - 1}%`} height={ROW}>
              <div class="name">{performer.name}</div>
            </foreignObject>
            {payouts.map((cents, i) => (
              <rect
                key={plans[i].id}
                class={`bar-${i}`}
                x={across(0)}
                y={TOP + row * ROW + 4 + i * (BAR + 2)}
                width={`${(WIDTH * cents) / end}%`}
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
