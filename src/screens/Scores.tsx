import type { Ref } from 'preact'
import { Fragment } from 'preact'
import { useId, useState } from 'preact/hooks'
import { HideNames, type NamesHidden } from '../components/HideNames.tsx'
import { LeftOut } from '../components/LeftOut.tsx'
import { clickInRow, NameButton } from '../components/NameButton.tsx'
import { Explained } from '../components/Term.tsx'
import { Working } from '../components/Working.tsx'
import { compareCopy, figure, score } from '../copy/compare.ts'
import { peopleCopy } from '../copy/people.ts'
import { scoresCopy } from '../copy/scores.ts'
import { type Comparison, compare } from '../logic/compare.ts'
import type { ScoredResult } from '../logic/score.ts'
import { type ScoreRow, scoreRows, sortRows } from '../logic/scores.ts'
import type { Scenario } from '../types.ts'
import { showFocused } from './focused.ts'
import type { SliderMoves } from './moves.ts'
import './scores.css'

/** Whether a laptop has room for this many measures, with results of up to this many characters. The sum is
    that of scores.css, in rem: the names, the results, and the scores and the total at their narrowest. */
const fitsLaptop = (measures: number, longest: number) =>
  9 + measures * Math.max(4.7, longest * 0.6 + 0.5) + (measures + 1) * 4.7 <= 61

interface Column {
  id: string
  heading: string
  /** The rest of the heading, for a screen reader. */
  of?: string
  /** In the sentence that says the order. */
  by: string
  /** Of anyone who isn't Incomplete. */
  keyOf: (row: ScoreRow) => string | number
}

export function Scores({
  heading,
  scenario,
  sample,
  stale,
  moves: { start, moved },
  names,
}: {
  heading: Ref<HTMLHeadingElement>
  /** With names hidden, it has none. */
  scenario: Scenario
  sample: boolean
  /** The team has changes that `scenario` doesn't. */
  stale: boolean
  moves: SliderMoves
  names: NamesHidden
}) {
  const { measures } = scenario
  const rows = scoreRows(scenario, start)
  const comparison = compare(scenario, start)
  const longest = Math.max(1, ...scenario.results.map(({ value }) => figure(value).length))

  const person: Column = {
    id: 'person',
    heading: scoresCopy.person,
    by: scoresCopy.byName,
    keyOf: ({ performer }) => performer.name,
  }
  const total: Column = {
    id: 'total',
    heading: scoresCopy.total,
    by: scoresCopy.byTotal,
    keyOf: (row) => row.total as number,
  }
  const pairs = measures.flatMap((measure, i): Column[] => {
    const of = scoresCopy.of(measure)
    const column = (id: string, heading: string, figureOf: (scored: ScoredResult) => number) => ({
      id: `${id} ${measure.id}`,
      heading,
      of,
      by: `${heading.toLowerCase()}${of}`,
      keyOf: (row: ScoreRow) => figureOf(row.scores[i] as ScoredResult),
    })
    return [
      column('result', scoresCopy.result, ({ value }) => value),
      column('score', scoresCopy.score, (scored) => scored.score),
    ]
  })

  const columns = [person, ...pairs, total]

  const [sort, setSort] = useState({ id: total.id, descending: true })
  // Another tab can take the measure away that it is sorted by.
  const sortedBy = columns.find(({ id }) => id === sort.id) ?? total
  const { descending } = sort
  const headingOf = (column: Column) => ({
    column,
    descending: column === sortedBy ? descending : undefined,
    // The other way round, or the way that is of most use first: the highest figure, or A.
    onSort: () =>
      setSort({
        id: column.id,
        descending: column === sortedBy ? !descending : column !== person,
      }),
  })

  const title = (
    <h2 ref={heading} tabIndex={-1}>
      {scoresCopy.title}
    </h2>
  )
  if (rows.length === 0) {
    return (
      <>
        {title}
        <LeftOut {...comparison} stale={stale} />
      </>
    )
  }
  return (
    <>
      {title}
      <p class="intro">
        <Explained words={scoresCopy.intro} />
      </p>
      <p class="hint">{scoresCopy.hint}</p>
      {moved && <p class="moved">{scoresCopy.moved(sample)}</p>}
      <div class="above-table">
        <p role="status">{scoresCopy.sorted(sortedBy.by, sortedBy === person, descending)}</p>
        <HideNames {...names} />
      </div>
      <div class={fitsLaptop(measures.length, longest) ? 'scrolls fits' : 'scrolls'}>
        <table
          class="score-table"
          aria-label={scoresCopy.table}
          style={{ '--measures': measures.length, '--longest': longest }}
          onKeyUp={showFocused}
        >
          <colgroup>
            <col class="person" />
            {measures.map(({ id }) => (
              <Fragment key={id}>
                <col class="result" />
                <col />
              </Fragment>
            ))}
            <col />
          </colgroup>
          <thead>
            <tr>
              {/* Nothing is over the names and the totals, so a keyboard comes to the total last. */}
              <td />
              {measures.map((measure, i) => (
                <th key={measure.id} scope="col" colSpan={2}>
                  <div>
                    {measure.name}
                    <span>{scoresCopy.weight(start[i])}</span>
                    <span>{scoresCopy.baseline(measure)}</span>
                    <span>{scoresCopy.goal(measure)}</span>
                  </div>
                </th>
              ))}
            </tr>
            <tr>
              {columns.map((column) => (
                <SortHeading key={column.id} {...headingOf(column)} />
              ))}
            </tr>
          </thead>
          {sortRows(rows, sortedBy.keyOf, descending).map((row) => (
            <PersonScores
              key={row.performer.id}
              row={row}
              scenario={scenario}
              comparison={comparison}
              weights={start}
              stale={stale}
            />
          ))}
        </table>
      </div>
      <p class="notice" role="note">
        {compareCopy.notice}
      </p>
    </>
  )
}

/** A column's heading: a button that sorts by it, and once it is, turns the order round. */
function SortHeading({
  column,
  descending,
  onSort,
}: {
  column: Column
  /** Undefined while the table is sorted by another column. */
  descending?: boolean
  onSort: () => void
}) {
  return (
    <th
      scope="col"
      aria-sort={descending === undefined ? undefined : descending ? 'descending' : 'ascending'}
    >
      <button type="button" onClick={onSort}>
        {column.heading}
        {column.of && <span class="unseen">{column.of}</span>}
        <svg width="8" height="12" aria-hidden="true">
          {descending === undefined && <path d="M1 4.5l3-3 3 3M1 7.5l3 3 3-3" />}
          {descending !== undefined && <path d={descending ? 'M0 4h8l-4 5z' : 'M0 8h8L4 3z'} />}
        </svg>
      </button>
    </th>
  )
}

/** One person's results and scores, what is missing for them, and the working. */
function PersonScores({
  row: { performer, scores, total },
  scenario: { measures },
  comparison: { plans, people, leftOut },
  weights,
  stale,
}: {
  row: ScoreRow
  scenario: Scenario
  comparison: Comparison
  weights: readonly number[]
  stale: boolean
}) {
  const [open, setOpen] = useState(false)
  // Not the person's own id, which can come from their name, and names can be hidden.
  const id = useId()
  const columns = 2 + 2 * measures.length
  const compared = people.find((one) => one.performer.id === performer.id)
  const { missing = [], unpaid = [] } =
    leftOut.find((one) => one.performer.id === performer.id) ?? {}
  const toggle = () => setOpen(!open)
  return (
    <tbody>
      <tr {...(total !== null && { class: 'opens', onClick: clickInRow(toggle) })}>
        <th scope="row">
          {total === null ? (
            <div class="no-arrow">{performer.name}</div>
          ) : (
            <NameButton name={performer.name} open={open} opens={id} onClick={toggle} />
          )}
        </th>
        {scores.map((scored, i) => (
          <Fragment key={measures[i].id}>
            <td>{scored && figure(scored.value)}</td>
            <td>
              {scored && score(scored.score)}
              {scored && scoresCopy.limit(scored) && <span> {scoresCopy.limit(scored)}</span>}
            </td>
          </Fragment>
        ))}
        <td>{total !== null && score(total)}</td>
      </tr>
      {total === null && (
        <tr class="mark">
          <td colSpan={columns}>
            <p>
              {stale && `${compareCopy.outdated} `}
              {peopleCopy.incomplete(missing)}
            </p>
          </td>
        </tr>
      )}
      {open && total !== null && (
        <Working
          person={compared ?? { scores, total, unpaid }}
          plans={plans}
          weights={weights}
          id={id}
          columns={columns}
          stale={stale}
        />
      )}
    </tbody>
  )
}
