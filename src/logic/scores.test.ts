import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sampleScenario } from '../data/sampleScenario.ts'
import { type ScoreRow, scoreRows, sortRows } from './scores.ts'

const weights = sampleScenario.measures.map(({ weightTenths }) => weightTenths)
const rows = scoreRows(sampleScenario, weights)
const ids = (sorted: ScoreRow[]) => sorted.map(({ performer }) => performer.id)
const total = (row: ScoreRow) => row.total ?? Number.NaN
const scoreOn = (measure: number) => (row: ScoreRow) => row.scores[measure]?.score ?? Number.NaN

test('the totals are those of the kickoff table', () => {
  // docs/decisions/kickoff.md, in points.
  const kickoff = [56, 88, 77.5, 45, 42, 81.5, 77, 57, 11.5, 93.5]
  assert.deepEqual(
    rows.map((row) => total(row) / 10_000),
    kickoff,
  )
})

test('people are sorted by a figure or a name, both ways', () => {
  const up = ['alex', 'jordan', 'sam', 'tom', 'dana', 'eva', 'mei', 'luis', 'priya', 'noor']
  assert.deepEqual(ids(sortRows(rows, total, false)), up)
  assert.deepEqual(ids(sortRows(rows, total, true)), up.toReversed())

  const named = ['Person 10', 'Eva', 'Person 2', 'Åsa'].map((name, i) => ({
    ...rows[i],
    performer: { ...rows[i].performer, id: name, name },
  }))
  const byName = (row: ScoreRow) => row.performer.name
  const names = ['Åsa', 'Eva', 'Person 2', 'Person 10']
  assert.deepEqual(ids(sortRows(named, byName, false)), names)
  assert.deepEqual(ids(sortRows(named, byName, true)), names.toReversed())
})

test('people who are level keep the order they were entered in, both ways', () => {
  // On the customer rating, Jordan is below the baseline and Alex at it: both score 0.
  const lowest = ids(sortRows(rows, scoreOn(2), false))
  const highest = ids(sortRows(rows, scoreOn(2), true))
  assert.deepEqual(lowest.slice(0, 2), ['jordan', 'alex'])
  assert.deepEqual(highest.slice(-2), ['jordan', 'alex'])
  const level = () => 1
  assert.deepEqual(ids(sortRows(rows, level, false)), ids(rows))
  assert.deepEqual(ids(sortRows(rows, level, true)), ids(rows))
})

test('the Incomplete come last in every order, and keep the scores they have', () => {
  const without = ['tom rating', 'noor tickets']
  const results = sampleScenario.results.filter(
    ({ performerId, measureId }) => !without.includes(`${performerId} ${measureId}`),
  )
  const some = scoreRows({ ...sampleScenario, results }, weights)
  assert.deepEqual(
    some[0].scores.map((one) => one && one.score / 10_000),
    [120, 10, null],
  )
  assert.equal(some[0].total, null)
  for (const keyOf of [total, scoreOn(1), (row: ScoreRow) => row.performer.name]) {
    for (const descending of [true, false]) {
      assert.deepEqual(ids(sortRows(some, keyOf, descending)).slice(-2), ['tom', 'noor'])
    }
  }
})
