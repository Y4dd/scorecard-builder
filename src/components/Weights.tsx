import { useRef, useState } from 'preact/hooks'
import { compareCopy, money, weight } from '../copy/compare.ts'
import { weightsCopy } from '../copy/weights.ts'
import type { biggestChange, Comparison } from '../logic/compare.ts'
import { FULL_WEIGHT, moveWeight, type Weighting, wholePercent } from '../logic/weights.ts'
import type { Measure } from '../types.ts'
import { Swatch } from './Swatch.tsx'
import { Term } from './Term.tsx'

/** How long the keys must rest before a move by keyboard counts as let go. This tool's own choice. */
const KEYS_REST_MS = 1000

/** A slider per measure, a way back to the start, and what the weights in use cost. */
export function Weights({
  measures,
  weighting,
  comparison: { plans, costs },
  biggest,
  onMove,
}: {
  measures: readonly Measure[]
  weighting: Weighting
  /** What the weights in use lead to. */
  comparison: Comparison
  /** What they changed the most, against the weights the scenario came with. */
  biggest: ReturnType<typeof biggestChange>
  /** Until `letGo` is true, every figure follows the weights but people keep their places. */
  onMove: (next: Weighting, letGo: boolean) => void
}) {
  // The move under way. A slider can report its last move and its end before the screen is redrawn, so
  // the end can't rely on `weighting`.
  const move = useRef<{ index: number; next: Weighting; rest?: number } | null>(null)
  const by = useRef<'keys' | 'pointer' | undefined>(undefined)
  const [spoken, setSpoken] = useState('')

  // shortcut: a slider that starts on a tenth can't be put back there by hand, only by Reset, let it
  // stop there too if people miss it
  function slide(index: number, to: number) {
    clearTimeout(move.current?.rest)
    const from = move.current?.next ?? weighting
    const dragged = by.current === 'pointer'
    const units = wholePercent(from.weights[index], to, dragged)
    const next = moveWeight(from, index, units)
    const rest = dragged ? undefined : window.setTimeout(letGo, KEYS_REST_MS)
    move.current = { index, next, rest }
    setSpoken('')
    onMove(next, false)
  }

  function letGo() {
    by.current = undefined
    if (!move.current) return
    const { index, next, rest } = move.current
    clearTimeout(rest)
    move.current = null
    setSpoken(weightsCopy.moved(measures, next.weights, index))
    onMove(next, true)
  }

  /** A browser reports no end when the slider is back where the press began, so this watches for it. */
  function press() {
    by.current = 'pointer'
    const over = new AbortController()
    const end = () => {
      over.abort()
      // Not at once: Firefox can report a last move right after this event.
      setTimeout(letGo)
    }
    window.addEventListener('pointerup', end, { signal: over.signal })
    window.addEventListener('pointercancel', end, { signal: over.signal })
  }

  function reset() {
    letGo()
    const weights = measures.map((measure) => measure.weightTenths)
    setSpoken(weightsCopy.wasReset(measures, weights))
    onMove({ weights }, true)
  }

  return (
    <section class="weights">
      <p class="biggest screen-only">
        {biggest ? weightsCopy.biggest : weightsCopy.hint}{' '}
        <span class="line">{biggest ? weightsCopy.changed(biggest) : weightsCopy.place}</span>
      </p>
      <fieldset aria-labelledby="weights">
        <div class="top">
          <h3 id="weights">
            <Term id="weight">{weightsCopy.heading}</Term>
          </h3>
          <button type="button" class="screen-only" onClick={reset}>
            {weightsCopy.reset}
          </button>
        </div>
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
              // Firefox could otherwise bring the last position back on a reload, without its weight.
              autocomplete="off"
              onKeyDown={() => {
                by.current = 'keys'
              }}
              onPointerDown={press}
              onInput={(event) => slide(i, event.currentTarget.valueAsNumber)}
              // A browser ends a move at every key press. Re-sorting at each would shuffle the list.
              onChange={() => {
                if (by.current !== 'keys') letGo()
              }}
              onBlur={letGo}
            />
            <span>{weight(weighting.weights[i])}</span>
          </div>
        ))}
      </fieldset>
      <p class="cost screen-only">
        {compareCopy.cost}
        {plans.map((plan, i) => (
          <span key={plan.id}>
            <Swatch plan={i as 0 | 1} />
            <span class="unseen">{plan.name} </span>
            {money(costs[i])}
          </span>
        ))}
      </p>
      <p class="unseen screen-only" role="status">
        {spoken}
      </p>
    </section>
  )
}
