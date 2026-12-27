import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sampleScenario } from '../data/sampleScenario.ts'
import { measuresCopy } from './measures.ts'

const [tickets, solved, rating] = sampleScenario.measures

test('the direction is said with the figures it comes from', () => {
  assert.equal(measuresCopy.direction(tickets), 'Higher is better: 80 scores 0 and 120 scores 100.')
  assert.equal(
    measuresCopy.direction({ ...rating, baseline: 30, goal: 12.5 }),
    'Lower is better: 30 scores 0 and 12.5 scores 100.',
  )
})

test('what the team reached, for every number of people', () => {
  const reached = { count: 10, lowest: 85, middle: 110, highest: 1300, theirs: 0 }
  const lower = { ...tickets, baseline: 120, goal: 80 }
  assert.deepEqual(
    [
      measuresCopy.spread({ ...reached, short: 0 }, tickets, 10),
      measuresCopy.spread({ ...reached, short: 1 }, tickets, 12),
      measuresCopy.spread({ ...reached, short: 3 }, lower, 10),
      measuresCopy.spread({ ...reached, count: 1, short: null }, tickets, 1),
      measuresCopy.spread({ ...reached, short: null, theirs: 10 }, tickets, 10),
      measuresCopy.spread({ ...reached, short: null, theirs: 9 }, tickets, 12),
    ],
    [
      'Results of 10 people: lowest 85, middle 110, highest 1,300. Of those, none is below the baseline.',
      'Results of 10 of 12 people: lowest 85, middle 110, highest 1,300. Of those, 1 is below the baseline and scores 0.',
      'Results of 10 people: lowest 85, middle 110, highest 1,300. Of those, 3 are above the baseline and score 0.',
      'Results of 1 person: lowest 85, middle 110, highest 1,300.',
      'Results of 10 people, still the sample’s: lowest 85, middle 110, highest 1,300.',
      'Results of 10 of 12 people, 9 of them still the sample’s: lowest 85, middle 110, highest 1,300.',
    ],
  )
})

test('how far the weights are from 100%', () => {
  assert.deepEqual([1000, 900, 1005, 0].map(measuresCopy.off), [
    '',
    '10% is missing.',
    'That is 0.5% too much.',
    '100% is missing.',
  ])
})

test('the notes say whose limits they are, and only where one is passed', () => {
  const many = (length: number) => Array.from({ length }, () => tickets)
  assert.deepEqual(
    [2, 5].map((length) => measuresCopy.notes(many(length))),
    [[], []],
  )
  const [few] = measuresCopy.notes(many(1))
  assert.match(few, /2 to 5 measures.*own convention, not science.*This team has 1\.$/)
  assert.match(measuresCopy.notes(many(6))[0], /This team has 6\.$/)
  const small = [
    { ...tickets, weightTenths: 50 },
    { ...solved, name: ' ', weightTenths: 99 },
    { ...rating, weightTenths: 0 },
  ]
  const [note, ...others] = measuresCopy.notes(small)
  assert.match(note, /10% or more.*own convention, not science/)
  assert.match(note, /Tickets closed has 5%, A measure without a name has 9\.9%\.$/)
  assert.deepEqual(others, [])
})

test('why a measure can’t go names every plan that pays on it', () => {
  const [planA] = sampleScenario.plans
  assert.ok(planA.type === 'threshold')
  const one = measuresCopy.inUse(tickets, [planA]).text
  assert.match(one, /while Plan A pays on it/)
  const two = measuresCopy.inUse(tickets, [planA, { ...planA, name: 'Old plan' }]).text
  assert.match(two, /while Plan A and Old plan pay on it/)
})
