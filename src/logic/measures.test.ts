import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sampleScenario } from '../data/sampleScenario.ts'
import { newMeasure, plansOn, resultsOf, withoutMeasure } from './measures.ts'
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
