import type { Ref } from 'preact'
import { noticesCopy } from '../copy/app.ts'
import { freeCopies, type Point, type Source, sources, sourcesCopy } from '../copy/sources.ts'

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
      {(['limits', 'rules'] as const).map((part) => (
        <section key={part}>
          <h3>{sourcesCopy[part]}</h3>
          <div>
            {points[part].map((point) => (
              <div key={point.title} class="point">
                <h4>{point.title}</h4>
                <p>{point.text}</p>
                <Citations {...point} />
              </div>
            ))}
          </div>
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

function Citations({ support, sources: lists }: Pick<Point, 'support' | 'sources'>) {
  return (
    <div class="citations">
      {support && (
        <p>
          {sourcesCopy.support} {support}
        </p>
      )}
      {lists.map(([kind, ids]) => (
        <p key={kind}>
          {kind}{' '}
          {ids.map((id, i) => {
            const [name, address, read]: Source = sources[id]
            const free = freeCopies[id]
            return (
              <span key={id}>
                {i > 0 && '; '}
                <a href={address}>{name}</a>
                {read && ` ${sourcesCopy.summaryOnly}`}
                {free && (
                  <>
                    {' ('}
                    <a href={free[0]}>
                      {free[1]}
                      <span class="unseen">{sourcesCopy.copyOf(name)}</span>
                    </a>
                    )
                  </>
                )}
              </span>
            )
          })}
        </p>
      ))}
    </div>
  )
}
