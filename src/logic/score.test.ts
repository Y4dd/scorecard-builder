import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sampleScenario } from '../data/sampleScenario.ts'
import { measureScore, scorePerson } from './score.ts'

const tickets = sampleScenario.measures[0] // 80 scores 0, 120 scores 100, capped at 120
const minutes = { ...tickets, baseline: 10, goal: 6 } // lower is better

test('a score, and whether the result was below baseline or capped', () => {
  const table = [
    // measure, result, score units, below baseline, capped
    [tickets, 100, 500_000, false, false],
    [tickets, 80, 0, false, false], // exactly the baseline is not below it
    [tickets, 70, 0, true, false], // 0, never negative
    [tickets, 79.99999999, 0, true, false], // too little to show in the score
    [tickets, 128, 1_200_000, false, false], // exactly the cap is not capped
    [tickets, 130, 1_200_000, false, true],
    [minutes, 7, 750_000, false, false],
    [minutes, 10, 0, false, false],
    [minutes, 12, 0, true, false],
    [minutes, 5, 1_200_000, false, true],
  ] as const
  for (const [measure, value, score, belowBaseline, capped] of table) {
    assert.deepEqual(measureScore(value, measure), { score, belowBaseline, capped }, `${value}`)
  }
})

test('one missing result means no total, and the other scores stay', () => {
  const { measures, results } = sampleScenario
  const without = results.filter((r) => r.performerId !== 'tom' || r.measureId !== 'solved')
  const { scores, total } = scorePerson(measures, without, 'tom', [400, 300, 300])
  assert.equal(total, null)
  assert.deepEqual(
    scores.map((scored) => scored && [scored.measure.id, scored.value, scored.score]),
    [['tickets', 130, 1_200_000], null, ['rating', 4.1, 166_667]],
  )
})
