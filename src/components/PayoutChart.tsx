import { change, compareCopy, money } from '../copy/compare.ts'
import type { compare } from '../logic/compare.ts'

const ROW = 30
const BAR = 10
const TOP = 28
// Positions across are percentages, so the chart fits any width while its text keeps its size.
const LEFT = 30
const WIDTH = 46
const across = (share: number) => `${LEFT + WIDTH * share}%`

/** Two bars per person, in the order given. The table holds the same figures for screen readers. */
// shortcut: a name longer than about 14 letters runs into the bars on a phone, wrap or shorten it once
// people can be entered (P2)
export function PayoutChart({ plans, people, mostCents }: ReturnType<typeof compare>) {
  const bottom = TOP + people.length * ROW
  // shortcut: the scale is cut in thirds, which is round for the sample's $600; pick round steps in P2
  const ticks = [0, 1 / 3, 2 / 3, 1]
  const title = compareCopy.chart(plans[0].name, plans[1].name)
  return (
    <figure>
      <figcaption>
        <h3>{title}</h3>
        <p class="hint">{compareCopy.chartOrder}</p>
      </figcaption>
      <svg class="chart" width="100%" height={bottom + 20} role="img" aria-label={title}>
        {plans.map((plan, i) => (
          <g key={plan.id}>
            <rect class={`bar-${i}`} x={across(i / 2)} y={4} width={12} height={BAR} />
            <text x={across(i / 2)} dx={18} y={13}>
              {plan.name}
            </text>
          </g>
        ))}
        {ticks.map((share) => (
          <g key={share}>
            <line class="grid" x1={across(share)} x2={across(share)} y1={TOP} y2={bottom} />
            <text class="tick" x={across(share)} y={bottom + 15}>
              {money(share * mostCents).replace('.00', '')}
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
            <text class="difference" x="100%" y={TOP + row * ROW + 19}>
              {change(difference)}
            </text>
          </g>
        ))}
      </svg>
    </figure>
  )
}
