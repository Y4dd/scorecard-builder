import type { ComponentChildren } from 'preact'
import { useId, useLayoutEffect, useRef } from 'preact/hooks'
import './question.css'

export interface QuestionWords {
  title: string
  text: string
  /** Does it. Say what it does, not "Yes". */
  yes: string
  /** Leaves everything as it is. */
  no: string
}

/**
 * Asks before something is replaced or deleted. It opens where it is mounted, so mount it when the
 * question comes up and take it away in `onAnswer`, at once. Escape is a no.
 *
 * What is asked about can stand between the words and the buttons, such as a preview (question.css, "wide").
 */
export function Question({
  words: { title, text, yes, no },
  onAnswer,
  children,
}: {
  /** Without `yes` there is nothing to do yet. */
  words: Omit<QuestionWords, 'yes'> & Partial<QuestionWords>
  onAnswer: (yes: boolean) => void
  children?: ComponentChildren
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const id = useId()
  useLayoutEffect(() => dialog.current?.showModal(), [])

  // Not from the `close` event: that comes a moment after the focus is back on the button that asked, and
  // a second press of it in between was lost.
  function answer(yes: boolean) {
    if (!dialog.current) return // answered and taken away, and its `close` event comes after that
    dialog.current.close() // gives the focus back
    onAnswer(yes)
  }

  return (
    <dialog
      ref={dialog}
      class={children ? 'question wide' : 'question'}
      aria-labelledby={id}
      aria-describedby={`${id}-text`}
      onCancel={() => answer(false)}
      // If the browser closes it in a way of its own. Otherwise it could never be asked again.
      onClose={() => answer(false)}
    >
      <h2 id={id}>{title}</h2>
      <p id={`${id}-text`}>{text}</p>
      {children}
      <div class="answers">
        {/* It has the focus when the question opens, unless a field before it asks for that. */}
        <button type="button" autofocus onClick={() => answer(false)}>
          {no}
        </button>
        {yes && (
          <button type="button" onClick={() => answer(true)}>
            {yes}
          </button>
        )}
      </div>
    </dialog>
  )
}
