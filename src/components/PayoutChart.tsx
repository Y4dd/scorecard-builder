import { change, compareCopy, planRule, scaleMoney, shortMoney } from '../copy/compare.ts'
import type { Comparison } from '../logic/compare.ts'
import { scaleSteps } from '../logic/scale.ts'
import type { Scenario } from '../types.ts'
import { Swatch } from './Swatch.tsx'
import { Explained } from './Term.tsx'

const ROW = 28
const BAR = 10
const TOP = 20
// Down, the sizes above are pixels at the usual text size, and grow with the reader's.
const em = (pixels: number) => `${pixels / 13}em`
// Positions across are percentages, so the chart fits any width.
const LEFT = 30
const WIDTH = 46
const barTop = (plan: number) => 4 + plan * (BAR + 2)
const across = (share: number) => `${LEFT + WIDTH * share}%`

/** A payout of nothing has no bar. In its place are its plan's square and "$0", or words for both plans. */
function Zeros({ payouts, top }: { payouts: readonly number[]; top: number }) {
  if (payouts.every((cents) => cents === 0)) {
    return (
      <text class="zero" x={across(0)} dx={em(4)} y={em(top + 19)}>
        {compareCopy.nothing}
      </text>
    )
  }
  const plan = payouts.indexOf(0)
  if (plan < 0) return null
  const y = top + barTop(plan)
  // Without the square, it would read as the label of the other plan's bar, right beside it.
  return (
    <>
      <rect
        class={`square bar-${plan}`}
        x={across(0)}
        y={em(y)}
        width={em(BAR)}
        height={em(BAR)}
        transform="translate(5)"
      />
      <text class="zero" x={across(0)} dx={em(19)} y={em(y + BAR - 1)}>
        {shortMoney(0)}
      </text>
    </>
  )
}

/** Two bars per person, in the order given. The table holds the same figures for screen readers. */
export function PayoutChart({
  scenario,
  plans,
  people,
  mostCents,
}: Comparison & { scenario: Scenario }) {
  const bottom = TOP + people.length * ROW
  const steps = scaleSteps(mostCents)
  const end = steps[steps.length - 1] || 1 // nobody can be paid anything
  return (
    <figure>
      <figcaption>
        <h3>{compareCopy.chart}</h3>
        {plans.map((plan, i) => (
          <p key={plan.id} class="rule">
            <Swatch plan={i as 0 | 1} />
            <Explained words={planRule(plan, scenario)} />
          </p>
        ))}
      </figcaption>
      <div class="chart-room">
        <svg
          class="chart"
          width="100%"
          height={em(bottom + 20)}
          role="img"
          aria-label={compareCopy.chart}
        >
          <text class="difference" x="100%" y={em(11)}>
            {compareCopy.difference}
          </text>
          {steps.map((cents) => (
            <g key={cents}>
              <line
                class="grid"
                x1={across(cents / end)}
                x2={across(cents / end)}
                y1={em(TOP)}
                y2={em(bottom)}
              />
              <text class="tick" x={across(cents / end)} y={em(bottom + 15)}>
                {scaleMoney(cents, mostCents)}
              </text>
            </g>
          ))}
          {people.map(({ performer, payouts, difference }, row) => (
            <g key={performer.id} class="person">
              {/* SVG text can't be cut short where the bars begin. */}
              <foreignObject x={0} y={em(TOP + row * ROW)} width={`${LEFT - 1}%`} height={em(ROW)}>
                <div class="name">
                  {/* Joined at a hyphen, or its second part would go to a third line, which isn't shown. */}
                  <span>{performer.name.replaceAll('-', '-\u2060')}</span>
                </div>
              </foreignObject>
              {payouts.map((cents, i) => (
                <rect
                  key={plans[i].id}
                  class={`bar-${i}`}
                  x={across(0)}
                  y={em(TOP + row * ROW + barTop(i))}
                  width={`${(WIDTH * cents) / end}%`}
                  height={em(BAR)}
                />
              ))}
              <Zeros payouts={payouts} top={TOP + row * ROW} />
              <text class="difference" x="100%" y={em(TOP + row * ROW + 19)}>
                {change(difference)}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </figure>
  )
}
