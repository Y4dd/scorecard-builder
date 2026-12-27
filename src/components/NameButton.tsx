/**
 * For the row the name is in, so that a click on any of its figures opens the working too. The name stays
 * the one control there for the keyboard and a screen reader.
 */
export const clickInRow = (onClick: () => void) => (event: MouseEvent) => {
  if ((event.target as Element).closest('button')) return
  // Not where it ends a drag that selects some of the figures, or is the second of a double click. A
  // click on what was selected before counts, but browsers let go of that only after this event.
  setTimeout(() => {
    if (getSelection()?.isCollapsed) onClick()
  })
}

/** A person's name in a table, which opens the working under their row. */
export function NameButton({
  name,
  open,
  opens,
  onClick,
}: {
  name: string
  open: boolean
  /** The id of what it opens. */
  opens: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      class="name-button"
      aria-expanded={open}
      aria-controls={open ? opens : undefined}
      onClick={onClick}
    >
      <svg class="chevron" width="8" height="10" aria-hidden="true">
        <path d="M2 1l4 4-4 4" />
      </svg>
      {name}
    </button>
  )
}
