import { useRef, useState } from 'preact/hooks'
import { compareCopy, money, weight } from '../copy/compare.ts'
import { weightsCopy } from '../copy/weights.ts'
import type { biggestChange, Comparison } from '../logic/compare.ts'
import { FULL_WEIGHT, moveWeight, type Weighting, wholePercent } from '../logic/weights.ts'
import type { Measure } from '../types.ts'
import { OneLine } from './OneLine.tsx'
import { Swatch } from './Swatch.tsx'
import { Term } from './Term.tsx'

/** How long the keys must rest before a move by keyboard counts as let go. This tool's own choice. */
const KEYS_REST_MS = 1000

/** How far a finger must go, in pixels, before its direction counts. This tool's own choice. */
const SWIPE_PX = 10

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
  /** Whose pay they changed the most, against the weights the scenario came with. */
  biggest: ReturnType<typeof biggestChange>
  /** Until `letGo` is true, every figure follows the weights but people keep their places. */
  onMove: (next: Weighting, letGo: boolean) => void
}) {
  // The move under way. A slider can report its last move and its end before the screen is redrawn, so
  // the end can't rely on `weighting`.
  const move = useRef<{ index: number; next: Weighting; rest?: number } | null>(null)
  // The pointer that came down on a slider. Firefox can report a last move right after it came up.
  const pointer = useRef<'down' | 'up' | null>(null)
  // A key was pressed since the last move ended or a pointer came down.
  const keyed = useRef(false)
  // What a screen reader is told about: the slider whose move just ended, or a reset. The words are put
  // together below, once the figures have followed.
  const [ended, setEnded] = useState<number | 'reset' | null>(null)

  // shortcut: a slider that starts on a tenth can't be put back there by hand, only by Reset, let it
  // stop there too if people miss it
  function slide(index: number, to: number) {
    clearTimeout(move.current?.rest)
    const from = move.current?.next ?? weighting
    const dragged = pointer.current !== null
    const units = wholePercent(from.weights[index], to, dragged)
    const next = moveWeight(from, index, units)
    const rest = dragged ? undefined : window.setTimeout(letGo, KEYS_REST_MS)
    move.current = { index, next, rest }
    setEnded(null)
    onMove(next, false)
  }

  function letGo() {
    keyed.current = false
    if (!move.current) return
    const { index, next, rest } = move.current
    clearTimeout(rest)
    move.current = null
    setEnded(index)
    onMove(next, true)
  }

  /** A browser reports no end when the slider is back where the press began, so this watches for it. */
  function press({ clientX, clientY, pointerType }: PointerEvent) {
    // A move by keyboard may still be under way. From here on, the pointer ends it.
    const before = move.current?.next ?? weighting
    clearTimeout(move.current?.rest)
    pointer.current = 'down'
    keyed.current = false
    const over = new AbortController()

    // A finger that lands on a slider may only be there to scroll the page. The browser then takes the
    // touch over and cancels it, but Chromium doesn't say so when the page was too busy to answer. So a
    // touch that goes up or down, and never mostly sideways, is a scroll too.
    // shortcut: the weights do change until then, wait for the direction first if people notice
    // shortcut: a small sideways move that drifts down snaps back, compare with the page's own scroll if
    // people meet it
    let way: 'across' | 'along' | undefined
    const follow = (event: PointerEvent) => {
      const across = Math.abs(event.clientX - clientX)
      const along = Math.abs(event.clientY - clientY)
      if (way === 'across' || Math.max(across, along) < SWIPE_PX) return
      way = across >= along ? 'across' : 'along'
    }
    if (pointerType === 'touch') {
      window.addEventListener('pointermove', follow, { signal: over.signal })
    }

    const end = ({ type }: Event) => {
      if (type === 'change' && keyed.current) return // see onChange below
      over.abort()
      pointer.current = 'up'
      const undo = type === 'pointercancel' || way === 'along'
      // At once, because the next touch can land before the rest is done, and starts from this.
      if (undo && move.current) move.current.next = before
      setTimeout(() => {
        pointer.current = null
        if (undo && move.current) {
          move.current = null
          // A copy, so the slider is drawn again even if its weight never changed.
          onMove({ ...before }, true)
        }
        letGo()
      })
    }
    // The last two in case a browser doesn't report the pointer's end, as when the window loses focus.
    for (const type of ['pointerup', 'pointercancel', 'change', 'blur']) {
      window.addEventListener(type, end, { signal: over.signal })
    }
  }

  function reset() {
    letGo()
    const weights = measures.map((measure) => measure.weightTenths)
    setEnded('reset')
    onMove({ weights }, true)
  }

  // One measure always has all the weight, so there is nothing to move.
  const movable = measures.length > 1
  return (
    <>
      <p class="biggest screen-only">
        {movable ? (
          <>
            {biggest.length > 0 ? weightsCopy.biggest : weightsCopy.hint}{' '}
            <OneLine
              words={
                biggest.length > 0 ? weightsCopy.changed(biggest) : ['', '', weightsCopy.place]
              }
            />
          </>
        ) : (
          weightsCopy.only
        )}
      </p>
      <fieldset aria-labelledby="weights">
        <div class="top">
          <h3 id="weights">
            <Term id="weight">{weightsCopy.heading}</Term>
          </h3>
          {movable && (
            <button type="button" class="screen-only" onClick={reset}>
              {weightsCopy.reset}
            </button>
          )}
        </div>
        {measures.map(({ id, name }, i) => (
          <div class="weight" key={id}>
            <label for={movable ? `weight-${id}` : undefined}>{name}</label>
            {movable && (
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
                  keyed.current = true
                  if (pointer.current === 'up') pointer.current = null
                }}
                // Another button opens a menu, and its end may not be reported.
                // shortcut: a Ctrl+click on a Mac may do the same, and arrow keys then wait for the next
                // click, leave it out too if anyone meets that
                onPointerDown={(event) => {
                  if (event.button === 0) press(event)
                }}
                onInput={(event) => slide(i, event.currentTarget.valueAsNumber)}
                // A browser ends a move at every key press, even during a drag. Re-sorting at each would
                // shuffle the list. A pointer ends its own move.
                onChange={() => {
                  if (!keyed.current && !pointer.current) letGo()
                }}
                // Pressing a slider takes the focus from the last one, and that is not the end of the press.
                onBlur={() => {
                  if (!pointer.current) letGo()
                }}
              />
            )}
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
        {ended === 'reset' && weightsCopy.wasReset(measures, weighting.weights)}
        {typeof ended === 'number' &&
          weightsCopy.moved(measures, weighting.weights, ended, biggest)}
      </p>
    </>
  )
}
