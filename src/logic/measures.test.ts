import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sampleScenario } from '../data/sampleScenario.ts'
import type { Scenario } from '../types.ts'
import {
  hasSmallWeight,
  newMeasure,
  plansOn,
  resultsOf,
  spread,
  withoutMeasure,
} from './measures.ts'
import { validate } from './validate.ts'

test('a new measure needs only a name, a baseline and a goal', () => {
  const measures = [...sampleScenario.measures, newMeasure('new')]
  const problems = validate({ ...sampleScenario, measures })
  assert.deepEqual(
    problems.map(({ field, measure }) => [field, measure?.id]),
    [
      ['name', 'new'],
      ['baseline', 'new'],
      ['goal', 'new'],
    ],
  )
  const filled = { ...newMeasure('new'), name: 'Calls', baseline: 10, goal: 5 }
  assert.deepEqual(
    validate({ ...sampleScenario, measures: [...sampleScenario.measures, filled] }),
    [],
  )
})

test('a measure goes with its results, and nothing else does', () => {
  assert.deepEqual(plansOn(sampleScenario, 'rating'), [])
  assert.equal(resultsOf(sampleScenario, 'rating').length, 10)
  const left = withoutMeasure(sampleScenario, 'rating')
  assert.deepEqual(
    left.measures.map(({ id }) => id),
    ['tickets', 'solved'],
  )
  assert.equal(left.results.length, 20)
  assert.deepEqual(
    { ...left, measures: null, results: null },
    { ...sampleScenario, measures: null, results: null },
  )
  // Nothing refers to it any more. Only its weight is missing.
  assert.deepEqual(
    validate(left).map(({ code }) => code),
    ['weightTotal'],
  )
})

test('a threshold plan needs its measure', () => {
  assert.deepEqual(
    plansOn(sampleScenario, 'tickets').map(({ name }) => name),
    ['Plan A'],
  )
})

test('the spread is the lowest, middle and highest result, and how many are short of the baseline', () => {
  const [tickets, solved, rating] = sampleScenario.measures
  assert.deepEqual(spread(sampleScenario, tickets), {
    count: 10,
    lowest: 85,
    middle: 110,
    highest: 130,
    short: 0,
    theirs: true,
  })
  assert.deepEqual(spread(sampleScenario, solved), {
    count: 10,
    lowest: 58,
    middle: 72.5,
    highest: 85,
    short: 1,
    theirs: true,
  })
  // The other way round, a result above the baseline is the one that scores 0. One at it isn't short.
  assert.equal(spread(sampleScenario, { ...rating, baseline: 4.5, goal: 4 })?.short, 3)
})

test('the results are the sample’s until one is typed over, whatever the measure and the people are called', () => {
  const [tickets] = sampleScenario.measures
  const [first, ...others] = sampleScenario.results
  const renamed = { ...tickets, name: 'Revenue', baseline: 1, goal: 2 }
  const theirs = (results: Scenario['results']) =>
    spread({ ...sampleScenario, performers: [], results }, renamed)?.theirs
  assert.equal(theirs(sampleScenario.results), true)
  // The others may be the team's own by now, and only equal the sample's.
  assert.equal(theirs([{ ...first, value: first.value + 1 }, ...others]), false)
  // Somebody who came with a file, with the same result.
  assert.equal(theirs([{ ...first, performerId: 'new' }]), false)
})

test('a spread of few results, of none, and before the figures are there', () => {
  const [tickets] = sampleScenario.measures
  const reached = (values: number[], measure = tickets) =>
    spread(
      {
        ...sampleScenario,
        results: values.map((value, i) => ({
          performerId: `p${i}`,
          measureId: measure.id,
          value,
        })),
      },
      measure,
    )
  assert.equal(reached([]), null)
  assert.deepEqual(reached([90]), {
    count: 1,
    lowest: 90,
    middle: 90,
    highest: 90,
    short: 0,
    theirs: false,
  })
  // One that isn't typed yet doesn't count.
  assert.equal(reached([100, Number.NaN, 70, 90])?.middle, 90)
  assert.equal(reached([100, Number.NaN, 70, 90])?.count, 3)
  assert.equal(reached([90], { ...tickets, goal: Number.NaN })?.short, null)
  assert.equal(reached([90], { ...tickets, goal: tickets.baseline })?.short, null)
})

test('a weight is small above 0% and under 10%', () => {
  const [tickets] = sampleScenario.measures
  const small = [0, 1, 33.3, 99, 100, 1000, Number.NaN].map((weightTenths) =>
    hasSmallWeight({ ...tickets, weightTenths }),
  )
  assert.deepEqual(small, [false, true, false, true, false, false, false])
})
