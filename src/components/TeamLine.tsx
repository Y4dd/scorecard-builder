import type { ComponentChildren, Ref, TargetedMouseEvent } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { teamCopy } from '../copy/team.ts'
import { show, showFocused } from '../screens/focused.ts'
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
  /** The same words, while the line is out of sight. */
  const copy = useRef<HTMLDivElement>(null)
  const [away, setAway] = useState(false)
  const inSight = Boolean(unsaved) && away

  useEffect(() => {
    const threshold = 0.9 // all of it, but for a part of a pixel
    const watch = new IntersectionObserver(
      (seen) => setAway(seen[seen.length - 1].intersectionRatio < threshold),
      { threshold },
    )
    watch.observe(line.current as Element)
    return () => watch.disconnect()
  }, [])

  // Never over what is in use: --in-sight is its height, which the styles keep free (shell.css).
  useLayoutEffect(() => {
    if (!copy.current) return
    const page = document.documentElement
    const over = copy.current
    // Otherwise the page stays where it is: somebody can have scrolled away from what has the focus.
    const isUnder = (el: Element) => {
      const [{ top, bottom }, cover] = [el.getBoundingClientRect(), over.getBoundingClientRect()]
      return top < cover.bottom && bottom > cover.top
    }
    const size = new ResizeObserver(() => {
      page.style.setProperty('--in-sight', `${over.offsetHeight}px`)
      const inUse = document.activeElement
      if (inUse && isUnder(inUse)) show(inUse)
    })
    size.observe(over)
    // It can have been scrolled there since. A slider stays where it is while it moves.
    const typed = ({ target }: Event) => {
      const field = target as Element
      if (field.matches('[type="text"]') && isUnder(field)) show(field)
    }
    // Not for every Enter: one that opened another screen leaves the focus on a title that can be far above.
    const reached = (event: KeyboardEvent) =>
      (event.key === 'Tab' || isUnder(event.target as Element)) && showFocused(event)
    addEventListener('input', typed)
    addEventListener('keyup', reached)
    return () => {
      size.disconnect()
      removeEventListener('input', typed)
      removeEventListener('keyup', reached)
      page.style.removeProperty('--in-sight')
    }
  }, [inSight])

  /** Does what a button says. One that leaves with its message hands the focus to the words that came. */
  const press = (act: () => void) => (event: TargetedMouseEvent<HTMLButtonElement>) => {
    const button = event.currentTarget
    act() // the store draws the page at once
    // Pressed by pointer, it can have left the focus in a field.
    if (button.isConnected || document.activeElement !== document.body) return
    // The whole line leaves too when the other tab's version can't be read. Then the page's title is next.
    const next = line.current ?? document.querySelector('h1')
    next?.focus({ preventScroll: true })
  }

  const words = unsaved && (
    <>
      <strong>{unsaved}</strong>{' '}
      {showsResults && stale && `${conflict || failed ? teamCopy.staleToo : teamCopy.stale} `}
      {why}
    </>
  )
  const buttons = conflict ? (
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
  )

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
        {words || (weightsMoved ? teamCopy.weightsMoved : teamCopy.saved)}
      </p>
      {buttons}
      <a href="#sample">{teamCopy.lookAtSample}</a>
      {children}
      {inSight && (
        <div ref={copy} class="in-sight">
          <p>{words}</p>
          {buttons}
        </div>
      )}
    </section>
  )
}
