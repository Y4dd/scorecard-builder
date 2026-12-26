import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sampleScenario } from '../data/sampleScenario.ts'
import type { Plan } from '../types.ts'
import { readScenario, SCHEMA_VERSION } from './read.ts'

const paid: Plan = { id: 'c', name: 'Paid', type: 'actual', payoutsCents: { tom: 100, eva: null } }

test('a scenario written as JSON comes back identical, with every type of plan', () => {
  const scenario = { ...sampleScenario, plans: [...sampleScenario.plans, paid] }
  assert.deepEqual(readScenario(JSON.stringify(scenario)), { ok: true, scenario })
  assert.equal(sampleScenario.schemaVersion, SCHEMA_VERSION)
})

test('each kind of unusable text is refused with its reason', () => {
  const [first, ...rest] = sampleScenario.measures
  const change = (changes: object) => JSON.stringify({ ...sampleScenario, ...changes })
  const cases: [text: string, ...reason: string[]][] = [
    ['', 'notJson'],
    ['{"schemaVersion": 1', 'notJson'],
    ['null', 'notAScenario'],
    ['7', 'notAScenario'],
    ['[]', 'notAScenario'],
    ['{"version": 1}', 'notAScenario'],
    [change({ schemaVersion: '1' }), 'notAScenario'],
    [change({ schemaVersion: 0 }), 'notAScenario'],
    [change({ schemaVersion: SCHEMA_VERSION + 1 }), 'newer'],
    // Nothing is guessed about a later version, even when it looks the same.
    [`{"schemaVersion": ${SCHEMA_VERSION + 1}}`, 'newer'],
    ['{"schemaVersion": 1}', 'damaged', 'name'],
    [change({ measures: [{ ...first, goal: null }, ...rest] }), 'damaged', 'measures.0.goal'],
    [change({ comparePlanIds: ['plan-a'] }), 'damaged', 'comparePlanIds.1'],
    [change({ plans: [{ ...paid, type: 'lottery' }] }), 'damaged', 'plans.0.type'],
  ]
  for (const [text, why, at] of cases) {
    assert.deepEqual(readScenario(text), at ? { ok: false, why, at } : { ok: false, why }, text)
  }
})

test('a complete scenario that breaks a rule is refused with its problems', () => {
  const read = readScenario(JSON.stringify({ ...sampleScenario, name: '' }))
  assert.ok(!read.ok && read.why === 'refused')
  assert.deepEqual(read.problems, [{ code: 'noName', field: 'name' }])
})

test('an older version goes through every step since, before its shape is checked', () => {
  const { period, ...old } = sampleScenario
  const steps = [
    (data: object) => ({ ...data, quarter: period }),
    ({ quarter, ...data }: Record<string, unknown>) => ({ ...data, period: quarter }),
  ]
  const now = { ok: true, scenario: { ...sampleScenario, schemaVersion: 3 } }
  assert.deepEqual(readScenario(JSON.stringify(old), steps), now)
  const second = { ...old, schemaVersion: 2, quarter: period }
  assert.deepEqual(readScenario(JSON.stringify(second), steps), now)
  assert.deepEqual(readScenario(JSON.stringify({ ...old, schemaVersion: 4 }), steps), {
    ok: false,
    why: 'newer',
  })
})

test('a step that trips over damaged data doesn’t stop the app', () => {
  const step = (data: Record<string, unknown>) => ({
    measures: (data.measures as object[]).map((measure) => measure),
  })
  const read = readScenario('{"schemaVersion": 1}', [step])
  assert.equal(!read.ok && read.why, 'damaged')
})
