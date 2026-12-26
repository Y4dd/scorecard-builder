import type { ComponentChildren, Ref } from 'preact'
import { teamCopy } from '../copy/team.ts'
import type { Saved, Store } from '../store/saved.ts'
import type { Scenario } from '../types.ts'

/** The line under the header with an own team: its name, and whether it is saved and why not. */
export function TeamLine({
  team,
  saved: { problems, failed, conflict },
  store,
  field,
  children,
}: {
  team: Scenario
  saved: Saved
  store: Store
  /** For the field with the name. */
  field: Ref<HTMLInputElement>
  /** The file buttons, on a row of their own. */
  children: ComponentChildren
}) {
  const unsaved = conflict || failed ? teamCopy.notSaved : problems.length > 0 && teamCopy.notYet
  const why = conflict ? teamCopy.conflict : failed ? teamCopy.failed : teamCopy.toFix(problems)
  return (
    <section class="team screen-only" aria-label={teamCopy.label}>
      <label>
        {teamCopy.name}
        <input
          ref={field}
          type="text"
          // Firefox could otherwise bring the last text back on a reload, without saving it.
          autocomplete="off"
          value={team.name}
          onInput={(event) => store.change({ ...team, name: event.currentTarget.value })}
        />
      </label>
      <p role="status">
        {unsaved ? (
          <>
            <strong>{unsaved}</strong> {why}
          </>
        ) : (
          teamCopy.saved
        )}
      </p>
      {conflict ? (
        <>
          <button type="button" onClick={store.keepThis}>
            {teamCopy.keepThis}
          </button>
          <button type="button" onClick={store.takeOther}>
            {teamCopy.takeOther}
          </button>
        </>
      ) : (
        failed && (
          <button type="button" onClick={store.retry}>
            {teamCopy.retry}
          </button>
        )
      )}
      <a href="#sample">{teamCopy.lookAtSample}</a>
      {children}
    </section>
  )
}
