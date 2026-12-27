import { freeCopies, type Point, type Source, sources, sourcesCopy } from '../copy/sources.ts'

/** Points with the studies behind each. */
export function Points({ of }: { of: readonly Point[] }) {
  return (
    <div>
      {of.map((point) => (
        <div key={point.title} class="point">
          <h4>{point.title}</h4>
          <p>{point.text}</p>
          <Citations {...point} />
        </div>
      ))}
    </div>
  )
}

export function Citations({ support, sources: lists }: Pick<Point, 'support' | 'sources'>) {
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
