import assert from 'node:assert/strict'
import { test } from 'node:test'
import { numberKinds } from '../copy/fields.ts'
import { readTyped } from './typed.ts'

test('reads numbers as people write them', () => {
  for (const [text, value] of [
    ['120', 120],
    [' 4.6 ', 4.6],
    ['.5', 0.5],
    ['1,250.50', 1250.5],
    ['$1,250', 1250],
    ['-3', -3],
    ['−3', -3],
    ['007', 7],
    ['-0', 0],
    ['0.30', 0.3],
    ['0.6666666666666666', 0.6666666666666666],
  ] as const) {
    assert.equal(readTyped(text), value, text)
  }
})

test('nothing typed is null, and anything that isn’t a number yet is NaN', () => {
  for (const text of ['', '  ']) assert.equal(readTyped(text), null)
  for (const text of [
    'abc',
    '-',
    '.',
    '12a',
    '1 2',
    '4,5',
    '1,25',
    '1e3',
    '0x10',
    'Infinity',
    'NaN',
    '62%',
    '€5',
    '5.',
  ]) {
    assert.ok(Number.isNaN(readTyped(text)), text)
  }
})

test('a % sign counts only where the number is a percentage', () => {
  assert.equal(readTyped('62%', 0, true), 62)
  assert.equal(readTyped('62 %', 0, true), 62)
  assert.equal(readTyped('62', 0, true), 62)
  assert.ok(Number.isNaN(readTyped('%', 0, true)))
})

test('cents and tenths are exact, and never rounded', () => {
  for (let cents = 0; cents <= 20_000; cents++) {
    assert.equal(readTyped((cents / 100).toFixed(2), 2), cents)
  }
  for (let tenths = 0; tenths <= 1000; tenths++) {
    assert.equal(readTyped((tenths / 10).toFixed(1), 1), tenths)
  }
  assert.equal(readTyped('4.123', 2), 412.3)
  assert.equal(readTyped('33.33', 1), 333.3)
})

test('money with 3 or more decimals that could be a thousand isn’t read as an amount', () => {
  const { read } = numberKinds.money
  for (const text of ['$1.500', '1.000', '12.500', '0.5000', '1,250.500', ' $1.500 ']) {
    assert.ok(Number.isNaN(read(text)), text)
  }
  for (const [text, cents] of [
    ['$1,500', 150_000],
    ['1.50', 150],
    ['1.5', 150],
    ['4.123', 412.3],
  ] as const) {
    assert.equal(read(text), cents, text)
  }
})

test('a number with more digits than can be held is refused, not rounded', () => {
  for (const text of ['0.12345678901234567890', '9007199254740993', '1'.padEnd(400, '0')]) {
    assert.ok(Number.isNaN(readTyped(text)), text)
  }
  assert.equal(readTyped('9007199254740992'), 9007199254740992)
})

test('what a field writes reads back as the same number, whatever it is', () => {
  const { number, weight, money } = numberKinds
  const whole = [0, 5, 275, 1000, 50_000, 125_050, -500, 1e21]
  // Numbers that can't be used, such as 16.67% and $0.007, come back as they were typed too.
  const others = [4.6, 0.1 + 0.2, 1e-7, 0.7, 412.3, 1666.7, -33.33]
  for (const value of [...whole, ...others]) {
    for (const { read, write } of [number, weight, money]) {
      assert.equal(read(write(value)), value, write(value))
    }
  }
  for (let hundredths = 0; hundredths <= 10_000; hundredths++) {
    const typed = String(hundredths / 100)
    assert.equal(weight.write(weight.read(typed) as number), `${typed}%`)
  }
  assert.equal(weight.write(166.7), '16.67%')
  assert.deepEqual([50_000, 125_050, 0.7, 412.3].map(money.write), [
    '$500',
    '$1,250.50',
    '0.007',
    '4.123',
  ])
})
