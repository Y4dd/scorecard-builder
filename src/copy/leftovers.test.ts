import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sampleScenario } from '../data/sampleScenario.ts'
import { list } from './compare.ts'
import { leftoversCopy as copy } from './leftovers.ts'

const [planA] = sampleScenario.plans
const line = (...left: Parameters<typeof copy.parts>) => {
  const parts = copy.parts(...left)
  const what = list.format(parts.map(({ text }) => text))
  return [`${copy.still} ${what}. ${copy.replace(parts.length)}`, parts.map(({ screen }) => screen)]
}

test('what is still the sample’s is listed in the order to replace it', () => {
  assert.deepEqual(line({ measures: true, people: 10, plan: planA }), [
    'Still the sample’s: the measures, 10 people, and Plan A. Replace them in that order to see your own team’s result.',
    ['measures', 'people', 'plans'],
  ])
  assert.deepEqual(line({ measures: false, people: 1, plan: undefined }), [
    'Still the sample’s: 1 person. Replace this to see your own team’s result.',
    ['people'],
  ])
  assert.deepEqual(copy.parts({ measures: false, people: 0, plan: undefined }), [])
})
