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
 * question comes up and take it away in `onAnswer`. Escape is a no.
 */
export function Question({
  words: { title, text, yes, no },
  onAnswer,
}: {
  words: QuestionWords
  onAnswer: (yes: boolean) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const id = useId()
  useLayoutEffect(() => dialog.current?.showModal(), [])
  return (
    <dialog
      ref={dialog}
      class="question"
      aria-labelledby={id}
      aria-describedby={`${id}-text`}
      onClose={(event) => onAnswer(event.currentTarget.returnValue === 'yes')}
    >
      <h2 id={id}>{title}</h2>
      <p id={`${id}-text`}>{text}</p>
      <div>
        {/* First, so it has the focus when the question opens. */}
        <button type="button" onClick={() => dialog.current?.close()}>
          {no}
        </button>
        <button type="button" onClick={() => dialog.current?.close('yes')}>
          {yes}
        </button>
      </div>
    </dialog>
  )
}
