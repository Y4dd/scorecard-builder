import type { ComponentChildren } from 'preact'
import { type TermId, termCopy, type Words } from '../copy/terms.ts'

/** A word a newcomer may not know. It is a button that opens what the word means. */
export function Term({ id, children }: { id: TermId; children: ComponentChildren }) {
  return (
    <button
      type="button"
      class="term"
      popovertarget={`about-${id}`}
      // Read out with the word, so nobody has to go looking for a text that opens elsewhere in the page.
      aria-describedby={`about-${id}`}
    >
      {children}
    </button>
  )
}

/** A text from src/copy, with its terms explained. */
export function Explained({ words }: { words: Words }) {
  return (
    <>
      {words.map((part) =>
        typeof part === 'string' ? (
          part
        ) : (
          <Term key={part[0]} id={part[0]}>
            {part[1]}
          </Term>
        ),
      )}
    </>
  )
}

/** What the terms mean, once per screen however often a word is on it. The browser opens and closes
 * them, one at a time, above the page, so nothing moves. */
export function Explanations() {
  return (
    <>
      {Object.entries(termCopy).map(([id, text]) => (
        <p key={id} id={`about-${id}`} popover="auto" class="explanation screen-only">
          {text}
        </p>
      ))}
    </>
  )
}
