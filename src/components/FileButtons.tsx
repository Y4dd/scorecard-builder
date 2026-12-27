import { useId, useRef, useState } from 'preact/hooks'
import { fileButtonsCopy, type Refusal } from '../copy/fileButtons.ts'
import { download } from '../store/download.ts'
import { type ReadResult, readScenario } from '../store/read.ts'
import type { Saved, Store } from '../store/saved.ts'
import type { Scenario } from '../types.ts'
import { Question } from './Question.tsx'
import './fileButtons.css'

/** As much as a browser stores, so far above any team. A film would stop the page while it is read. */
const MAX_BYTES = 5 * 1024 * 1024

async function readFile(file: File): Promise<ReadResult | Refusal> {
  if (file.size > MAX_BYTES) return { ok: false, why: 'notJson' }
  try {
    return readScenario(await file.text())
  } catch {
    return { ok: false, why: 'unread' }
  }
}

/**
 * Downloads a copy of the team, opens a file, and says where the team is kept. It is in the lines under
 * the header, or in the footer on a phone, and in the header while the sample shows.
 */
export function FileButtons({
  saved,
  store,
  sample,
  onOpen,
}: {
  saved: Saved
  store: Store
  /** The sample shows, so there is nothing to download, only a file to open. */
  sample: boolean
  /** Puts a scenario from a file in place of the team and shows it. */
  onOpen: (scenario: Scenario) => void
}) {
  const { team, valid, copy, failed, conflict } = saved
  const input = useRef<HTMLInputElement>(null)
  const reminder = useId()
  /** A copy is the last version without problems, so it lacks what was changed since. */
  const behind = saved.problems.length > 0
  const backup = (team: Scenario, behind: boolean) =>
    fileButtonsCopy.backup(team, copy, !failed && !conflict, behind)
  // shortcut: a phone turned while a file is picked or asked about counts as a no, because the buttons move
  // (main.tsx), keep `picked` in the app if anyone meets that
  const [picked, setPicked] = useState<{ name: string; read: ReadResult | Refusal } | null>(null)
  const choose = () => input.current?.click()

  function answer(yes: boolean) {
    setPicked(null)
    if (!yes || !picked) return
    if (!picked.read.ok) return choose()
    onOpen(picked.read.scenario)
    store.noteCopy('opened')
  }

  return (
    <div class="files">
      {!sample && team && valid && (
        <button
          type="button"
          aria-describedby={behind ? reminder : undefined}
          onClick={() => {
            download(fileButtonsCopy.fileName(valid.name, new Date()), JSON.stringify(valid))
            store.noteCopy('downloaded')
          }}
        >
          {fileButtonsCopy.download}
        </button>
      )}
      <button type="button" onClick={choose}>
        {fileButtonsCopy.open}
      </button>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={async ({ currentTarget }) => {
          const file = currentTarget.files?.[0]
          if (file) setPicked({ name: file.name, read: await readFile(file) })
          currentTarget.value = '' // or the same file couldn't be picked again
        }}
      />
      {!sample && team && (
        // Always with room for what it says after a change that is saved, and after one that can't be, so
        // neither moves the page.
        <p
          data-saved={backup({ ...team, updatedAt: '' }, false)}
          data-held={backup({ ...team, updatedAt: '' }, true)}
        >
          <span id={reminder}>{backup(team, behind)}</span>
        </p>
      )}
      {picked && (
        <Question
          words={
            picked.read.ok
              ? fileButtonsCopy.ask(picked.read.scenario, saved)
              : fileButtonsCopy.refuse(picked.name, picked.read)
          }
          onAnswer={answer}
        />
      )}
    </div>
  )
}
