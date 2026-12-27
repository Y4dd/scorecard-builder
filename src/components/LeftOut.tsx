import { compareCopy, leftOutLines } from '../copy/compare.ts'
import type { Comparison } from '../logic/compare.ts'

/** Who can't be compared, what is missing for them, and where to fill it in. */
export function LeftOut({
  people,
  leftOut,
  stale,
}: Pick<Comparison, 'people' | 'leftOut'> & {
  /** The team has changes that can't be saved, so these figures lack them. They may fill it in. */
  stale?: boolean
}) {
  const empty = people.length === 0 && leftOut.length === 0
  const nobody = empty ? compareCopy.noPeople : compareCopy.nobody
  return (
    <p class="left-out">
      {stale && `${compareCopy.outdated} `}
      <strong>{people.length === 0 ? nobody : compareCopy.leftOut(leftOut.length)}</strong>{' '}
      {leftOutLines(leftOut).map((line) => (
        <span key={line}>{line} </span>
      ))}
      {!stale && (
        <a class="screen-only" href="#people">
          {empty ? compareCopy.addPeople : compareCopy.fillIn}
        </a>
      )}
    </p>
  )
}
