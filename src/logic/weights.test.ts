import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FULL_WEIGHT, moveWeight, type Weighting, wholePercent } from './weights.ts'

const sample: Weighting = { weights: [400, 300, 300] }

// Two to five measures, chosen to rescale badly: thirds, tiny weights, zeros, near-equal weights.
const sets = [
  [500, 500],
  [1, 999],
  [400, 300, 300],
  [333, 333, 334],
  [1, 1, 998],
  [0, 370, 630],
  [117, 283, 299, 301],
  [0, 0, 7, 993],
  [200, 200, 200, 200, 200],
  [143, 7, 611, 0, 239],
  [3, 5, 11, 401, 580],
]

test('every slider at every position: totals 100, never negative, proportions kept', () => {
  for (const weights of sets) {
    for (const index of weights.keys()) {
      let previous = moveWeight({ weights }, index, 0).weights
      const others = FULL_WEIGHT - weights[index]
      for (let units = 0; units <= FULL_WEIGHT; units++) {
        const moved = moveWeight({ weights }, index, units).weights
        const where = `${weights} with ${index} at ${units}: ${moved}`
        assert.equal(moved[index], units, where)
        assert.equal(
          moved.reduce((sum, weight) => sum + weight),
          FULL_WEIGHT,
          where,
        )
        for (const [i, weight] of moved.entries()) {
          assert.ok(Number.isInteger(weight) && weight >= 0, where)
          if (i === index) continue
          assert.ok(weight <= previous[i], `another weight rose: ${where}`)
          const share = ((FULL_WEIGHT - units) * weights[i]) / others
          assert.ok(Math.abs(weight - share) < 2, `more than two tenths off its share: ${where}`)
        }
        previous = moved
      }
    }
  }
})

test('one point on the sample splits evenly', () => {
  assert.deepEqual(moveWeight(sample, 0, 410).weights, [410, 295, 295])
})

test('away and back returns the starting weights, in one move or many', () => {
  for (const weights of sets) {
    for (const index of weights.keys()) {
      const start: Weighting = { weights }
      for (const stops of [[0], [FULL_WEIGHT], [413, 414, FULL_WEIGHT, 0, 87]]) {
        let now = start
        for (const units of stops) now = moveWeight(now, index, units)
        assert.deepEqual(moveWeight(now, index, weights[index]), start)
      }
    }
  }
})

test('a second slider moved away and back in between changes nothing', () => {
  const start: Weighting = { weights: [400, 351, 249] }
  let now = moveWeight(start, 0, FULL_WEIGHT)
  now = moveWeight(now, 1, 500)
  now = moveWeight(now, 1, 0)
  assert.deepEqual(moveWeight(now, 0, 400), start)
})

test('when all the others are 0, they share the rest equally, the first listed taking the odd tenth', () => {
  assert.deepEqual(moveWeight({ weights: [1000, 0, 0] }, 0, 399).weights, [399, 301, 300])
  assert.deepEqual(moveWeight({ weights: [0, 0, 1000, 0] }, 2, 0).weights, [334, 333, 0, 333])
})

test('a weight of 0 stays 0 when another slider moves', () => {
  assert.deepEqual(moveWeight({ weights: [500, 500, 0] }, 0, 200).weights, [200, 800, 0])
})

test('a single measure keeps all the weight', () => {
  assert.deepEqual(moveWeight({ weights: [1000] }, 0, 300).weights, [1000])
})

test('a value that is not a weight is refused, so NaN can never spread', () => {
  for (const units of [Number.NaN, -1, 1001, 27.5, Number.POSITIVE_INFINITY]) {
    assert.throws(() => moveWeight(sample, 0, units), RangeError)
  }
})

test('a slider goes to a whole percent: the next one by key, the nearest one otherwise', () => {
  for (const [from, up, down] of [
    [400, 410, 390],
    [275, 280, 270],
    [243, 250, 240],
    [999, 1000, 990],
    [1, 10, 0],
  ]) {
    assert.equal(wholePercent(from, from + 1, false), up, `up from ${from}`)
    assert.equal(wholePercent(from, from - 1, false), down, `down from ${from}`)
  }
  // Page up, and a drag of one pixel or many.
  assert.equal(wholePercent(275, 375, false), 380)
  assert.equal(wholePercent(400, 401, true), 400)
  assert.equal(wholePercent(275, 279, true), 280)
  assert.equal(wholePercent(400, 996, true), 1000)
})
