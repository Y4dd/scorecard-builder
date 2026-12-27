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
