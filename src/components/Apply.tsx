import { weightsCopy } from '../copy/weights.ts'

/** Keeps the sliders' weights as the team's own, and always says whether they are. */
export function Apply({
  moved,
  blocked,
  onApply,
}: {
  /** The sliders' weights differ from the team's own. */
  moved: boolean
  /** The team has a change that can't be saved yet. */
  blocked: boolean
  onApply: () => void
}) {
  return (
    <div class="apply screen-only">
      {/* Always there, like Reset: a button that goes when it is pressed loses the keyboard's place. */}
      {!blocked && (
        <button type="button" onClick={() => moved && onApply()} aria-describedby="applied">
          {weightsCopy.apply}
        </button>
      )}
      <p id="applied" role="status">
        {blocked ? weightsCopy.cantApply : moved ? weightsCopy.notApplied : weightsCopy.applied}
      </p>
    </div>
  )
}
