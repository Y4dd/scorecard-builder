import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newPlan } from '../logic/plans.ts'
import type { Plan } from '../types.ts'
import { importCsvCopy } from './importCsv.ts'

const plan = (name: string): Plan => ({ ...newPlan('actual', name), name })
const nothing = {
  file: 'a.csv',
  read: 3,
  incomplete: 0,
  leaving: 0,
  goes: { results: 0, payouts: 0 },
  isNew: false,
  unpaid: false,
  emptied: [],
}

test('the question names what goes, one or many', () => {
  const { ask } = importCsvCopy
  assert.deepEqual(ask(nothing), {
    title: 'Add 3 people from a.csv?',
    text: '',
    yes: 'Add them',
    no: 'Don’t add them',
  })
  assert.equal(ask({ ...nothing, file: null, read: 1 }).title, 'Add this person?')
  assert.equal(ask({ ...nothing, file: null, read: 2 }).title, 'Add these 2 people?')
  const one = ask({
    ...nothing,
    file: null,
    read: 1,
    incomplete: 1,
    leaving: 1,
    goes: { results: 1, payouts: 1 },
    emptied: [plan('Paid in May')],
  })
  assert.deepEqual(one, {
    title: 'Replace 1 person with this one?',
    text: 'The person in this team goes, with 1 result and 1 actual payout, and can’t be brought back unless you have a copy. The new person is Incomplete. Paid in May has no actual payouts after that.',
    yes: 'Replace this person',
    no: 'Keep my people',
  })
  const many = ask({
    ...nothing,
    leaving: 4,
    incomplete: 2,
    paidTo: plan('Paid in May'),
    emptied: [plan('April'), plan(' ')],
  })
  assert.equal(many.title, 'Replace 4 people with the 3 from a.csv?')
  assert.equal(
    many.text,
    'Everyone in this team goes and can’t be brought back unless you have a copy. Of the new 3, 2 are Incomplete. The actual payouts go into the plan Paid in May. April and New plan have no actual payouts after that.',
  )
  const added = ask({ ...nothing, paidTo: plan('Current bonus'), isNew: true })
  assert.equal(added.text, 'The actual payouts go into a new plan, Current bonus.')
  const abbreviated = ask({ ...nothing, paidTo: plan('Paid in Dec.') })
  assert.equal(abbreviated.text, 'The actual payouts go into the plan Paid in Dec.')
})

test('a team that compares actual payouts is told what happens without them', () => {
  const sentence =
    'Without amounts in an “actual_payout” column, everyone is left out of both plans until you type them.'
  const { ask, pasteText } = importCsvCopy
  assert.equal(ask({ ...nothing, unpaid: true }).text, sentence)
  // After what it follows from.
  assert.equal(
    ask({ ...nothing, unpaid: true, emptied: [plan('April')] }).text,
    `April has no actual payouts after that. ${sentence}`,
  )
  const columns = 'The names have to be “name”, “role”, and “bonus_opportunity”.'
  assert.ok(pasteText([], true).endsWith(`${columns} ${sentence}`))
  assert.ok(pasteText([], false).endsWith(columns))
})

test('a result is written so that a comma can’t be taken for a decimal mark', () => {
  const written = [4125, 4.125, -1250.5, 0, null].map(importCsvCopy.result)
  assert.deepEqual(written, ['4125', '4.125', '−1250.5', '0', ''])
})
