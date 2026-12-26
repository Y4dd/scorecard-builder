import type { NamedLine } from '../copy/compare.ts'

/**
 * Text that takes exactly one line on the screen, whatever is in it, or nothing. What changes above the
 * sliders is written like this, so that they never move. A name that is too long is cut short: the table
 * has all of it.
 */
export function OneLine({ words }: { words: NamedLine | undefined }) {
  return (
    <span class="one-line">
      {words && (
        <>
          {words[0]}
          <span>{words[1]}</span>
          {words[2]}
        </>
      )}
    </span>
  )
}
