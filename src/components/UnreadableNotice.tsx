import { useState } from 'preact/hooks'
import { teamCopy } from '../copy/team.ts'
import { download } from '../store/download.ts'
import { type Store, TEAM_KEY, type Unreadable } from '../store/saved.ts'
import { Question } from './Question.tsx'

/** Says that there is saved data this app can't read, and hands it out as it is. */
export function UnreadableNotice({ item, store }: { item: Unreadable; store: Store }) {
  const [asking, setAsking] = useState(false)
  return (
    <section class="unreadable screen-only">
      <p>{teamCopy.unreadable(item)}</p>
      <button type="button" onClick={() => download(teamCopy.downloadName, item.text)}>
        {teamCopy.download}
      </button>
      {item.key !== TEAM_KEY && (
        <button type="button" onClick={() => setAsking(true)}>
          {teamCopy.delete}
        </button>
      )}
      {asking && (
        <Question
          words={teamCopy.askDelete}
          onAnswer={(yes) => {
            setAsking(false)
            if (yes) store.forget(item)
          }}
        />
      )}
    </section>
  )
}
