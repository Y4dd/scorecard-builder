import { weight } from '../copy/compare.ts'
import { weightsCopy } from '../copy/weights.ts'
import type { Comparison } from '../logic/compare.ts'
import { FULL_WEIGHT, moveWeight, type Weighting } from '../logic/weights.ts'
import type { Measure } from '../types.ts'
import { Term } from './Term.tsx'

/** A slider per measure. */
export function Weights({
  measures,
  weighting,
  onMove,
}: {
  measures: readonly Measure[]
  weighting: Weighting
  /** What the weights in use lead to, for the total cost beside the sliders (P1-T5). */
  comparison: Comparison
  /** Until `letGo` is true, every figure follows the weights but people keep their places. */
  onMove: (next: Weighting, letGo: boolean) => void
}) {
  return (
    <section class="weights">
      <h3>
        <Term id="weight">{weightsCopy.heading}</Term>
      </h3>
      <p class="hint screen-only">{weightsCopy.hint}</p>
      {measures.map(({ id, name }, i) => (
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
            style={{ '--share': weighting.weights[i] / FULL_WEIGHT }}
            aria-valuetext={weight(weighting.weights[i])}
            onInput={(event) =>
              onMove(moveWeight(weighting, i, event.currentTarget.valueAsNumber), true)
            }
          />
          <span>{weight(weighting.weights[i])}</span>
        </div>
      ))}
    </section>
  )
}
