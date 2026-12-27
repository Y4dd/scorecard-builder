import type { ComponentChildren, Ref, TargetedMouseEvent } from 'preact'
import { useRef } from 'preact/hooks'
import { teamCopy } from '../copy/team.ts'
import type { Saved, Store } from '../store/saved.ts'
import type { Scenario } from '../types.ts'

/** The line under the header with an own team: its name, and whether it is saved and why not. */
export function TeamLine({
  team,
  saved: { problems, failed, conflict },
  store,
  field,
  showsResults,
  weightsMoved,
  namesHidden,
  children,
}: {
  team: Scenario
  saved: Saved
  store: Store
  /** For the field with the name. */
  field: Ref<HTMLInputElement>
  /** The screen shows figures, which are those of the last version without problems. */
  showsResults: boolean
  /** The screen shows figures, and the sliders on Compare are moved and not applied: a reload loses that.
   * Where a team is typed in, the line is about what was typed. */
  weightsMoved: boolean
  namesHidden: boolean
  /** The rows below: the file buttons, unless they are in the footer, and what is still the sample's. */
  children: ComponentChildren
}) {
  const stale = problems.length > 0
  const unsaved = conflict || failed ? teamCopy.notSaved : stale && teamCopy.notYet
  const why = conflict
    ? teamCopy.conflict
    : failed
      ? teamCopy.failed
      : stale && teamCopy.toFix(problems, namesHidden)
  const line = useRef<HTMLParagraphElement>(null)

  /** Does what a button says. One that leaves with its message hands the focus to the words that came. */
  const press = (act: () => void) => (event: TargetedMouseEvent<HTMLButtonElement>) => {
    const button = event.currentTarget
    act() // the store draws the page at once
    if (button.isConnected) return
    // The whole line leaves too when the other tab's version can't be read. Then the page's title is next.
    const next = line.current ?? document.querySelector('h1')
    next?.focus({ preventScroll: true })
  }

  return (
    <section class="team screen-only" aria-label={teamCopy.label}>
      <label>
        {teamCopy.name}
        <input
          ref={field}
          type="text"
          // Firefox could otherwise bring the last text back on a reload, without saving it.
          autocomplete="off"
          spellcheck={false} // as in Field.tsx
          value={team.name}
          style={{ '--letters': team.name.length }}
          onInput={(event) => store.change({ ...team, name: event.currentTarget.value })}
        />
      </label>
      <p ref={line} role="status" tabIndex={-1}>
        {unsaved ? (
          <>
            <strong>{unsaved}</strong>{' '}
            {showsResults && stale && `${conflict || failed ? teamCopy.staleToo : teamCopy.stale} `}
            {why}
          </>
        ) : weightsMoved ? (
          teamCopy.weightsMoved
        ) : (
          teamCopy.saved
        )}
      </p>
      {conflict ? (
        <>
          <button type="button" onClick={press(store.keepThis)}>
            {teamCopy.keepThis}
          </button>
          <button type="button" onClick={press(store.takeOther)}>
            {teamCopy.takeOther}
          </button>
        </>
      ) : (
        failed && (
          <button type="button" onClick={press(store.retry)}>
            {teamCopy.retry}
          </button>
        )
      )}
      <a href="#sample">{teamCopy.lookAtSample}</a>
      {children}
    </section>
  )
}
