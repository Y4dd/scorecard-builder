import type { Ref } from 'preact'
import { Citations, Points } from '../components/Points.tsx'
import { noticesCopy } from '../copy/app.ts'
import { sourcesCopy } from '../copy/sources.ts'

const { points, matrix } = sourcesCopy

/** The research behind the tool, what it can't tell, and which limits are the tool's own. */
export function Sources({
  heading,
  back,
}: {
  heading: Ref<HTMLHeadingElement>
  /** The address of the comparison it was opened from. */
  back: string
}) {
  return (
    <>
      <p class="screen-only">
        <a href={back}>{sourcesCopy.back}</a>
      </p>
      <h2 ref={heading} tabIndex={-1}>
        {sourcesCopy.title}
      </h2>
      {sourcesCopy.intro.map((text) => (
        <p key={text}>{text}</p>
      ))}
      {(['limits', 'rules', 'checklist'] as const).map((part) => (
        <section key={part}>
          <h3>{sourcesCopy[part]}</h3>
          <Points of={points[part]} />
        </section>
      ))}
      <section>
        <h3>{sourcesCopy.scoring}</h3>
        <div>
          <p>{matrix.text}</p>
          <Citations {...matrix} />
        </div>
      </section>
      <section>
        <h3>{sourcesCopy.choices}</h3>
        <div>
          <p>{sourcesCopy.choicesHint}</p>
          <ul>
            {sourcesCopy.choicesList.map((choice) => (
              <li key={choice}>{choice}</li>
            ))}
          </ul>
        </div>
      </section>
      <section>
        <h3>{noticesCopy.heading}</h3>
        <div>
          <p>
            {/* shortcut: only a build writes the file, so `npm run dev` has none, serve it there if needed */}
            <a href={`${import.meta.env.BASE_URL}${noticesCopy.file}`}>{noticesCopy.link}</a>
          </p>
        </div>
      </section>
    </>
  )
}
