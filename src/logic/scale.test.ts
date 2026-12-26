import assert from 'node:assert/strict'
import { test } from 'node:test'
import { scaleSteps } from './scale.ts'

test('the scale has round steps and covers the most, whatever the amount', () => {
  assert.deepEqual(scaleSteps(60_000), [0, 20_000, 40_000, 60_000]) // the sample's $600
  assert.deepEqual(scaleSteps(60_001), [0, 25_000, 50_000, 75_000])
  assert.deepEqual(scaleSteps(180_000), [0, 100_000, 200_000])
  assert.deepEqual(scaleSteps(1), [0, 1])
  assert.deepEqual(scaleSteps(7), [0, 5, 10]) // never 2.5 cents
  assert.deepEqual(scaleSteps(0), [0])
  for (let most = 1; most < 1e12; most = Math.ceil(most * 1.07)) {
    const steps = scaleSteps(most)
    assert.ok(steps.length >= 2 && steps.length <= 4, String(most))
    const last = steps[steps.length - 1]
    assert.ok(last >= most && most > last * 0.5, `${most} fills too little of ${last}`)
  }
})
