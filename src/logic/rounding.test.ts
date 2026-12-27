import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  distance,
  halfway,
  payoutCents,
  rawScore,
  SCORE_UNITS,
  toScoreUnits,
  totalScore,
} from './rounding.ts'
import { FULL_WEIGHT, moveWeight, WEIGHT_UNITS } from './weights.ts'

const measures = [
  { baseline: 80, goal: 120 },
  { baseline: 60, goal: 80 },
  { baseline: 4, goal: 4.6 },
]
const weights = [400, 300, 300]
const limit = (raw: number, cap = 120) => Math.min(Math.max(raw, 0), toScoreUnits(cap))
const scoresOf = (results: number[]) =>
  results.map((result, i) => limit(rawScore(result, measures[i].baseline, measures[i].goal)))

// The figures as the working shows them.
const shownScore = (units: number) => String(units / SCORE_UNITS)
const shownWeight = (units: number) => String(units / WEIGHT_UNITS)
const shownMoney = (cents: number) => (cents / 100).toFixed(2)

/** Reads a printed figure as a whole number of its last allowed decimal place. */
function read(text: string, places: number): bigint {
  const [whole, fraction = ''] = text.split('.')
  assert.ok(fraction.length <= places, `${text} shows more than ${places} decimals`)
  return BigInt(whole + fraction.padEnd(places, '0'))
}

/** Rounds as on paper: drop the last digits, and add one if the first dropped digit is 5 or more. */
function dropDigits(value: bigint, digits: number): bigint {
  const text = value.toString().padStart(digits + 1, '0')
  const kept = BigInt(text.slice(0, -digits))
  return text[text.length - digits] >= '5' ? kept + 1n : kept
}

/** The payout worked out from printed scores, weights and bonus opportunity alone. */
function byHand(scores: string[], shownWeights: string[], bonus: string) {
  const sum = scores.reduce((t, score, i) => t + read(score, 4) * read(shownWeights[i], 1), 0n)
  const total = dropDigits(sum, 3) // 4 + 1 decimals and a percentage make 7, kept to 4
  return { total, cents: dropDigits(total * read(bonus, 2), 6) }
}

/** True when `rounded` is the nearest whole number to top / bottom, with halves going up. */
const isNearest = (rounded: number, top: bigint, bottom: bigint) => {
  const twice = 2n * BigInt(rounded) * bottom
  return twice - bottom <= 2n * top && 2n * top < twice + bottom
}

test('130 tickets, 62% and 4.1 pays $280.00, and so does the working', () => {
  const scores = scoresOf([130, 62, 4.1])
  assert.deepEqual(scores.map(shownScore), ['120', '10', '16.6667'])
  const total = totalScore(scores, weights)
  assert.equal(shownScore(total), '56')
  assert.equal(payoutCents(50000, total), 28000)
  assert.equal(byHand(scores.map(shownScore), weights.map(shownWeight), '500.00').cents, 28000n)
})

test('120 tickets, 60% and 4.2 totals exactly 50, so it meets a minimum of 50', () => {
  const total = totalScore(scoresOf([120, 60, 4.2]), weights)
  assert.equal(total, 500_000)
  assert.equal(toScoreUnits(50), 500_000)
  assert.equal(toScoreUnits(62.5), 625_000)
  assert.equal(payoutCents(50000, total), 25000)
})

test('halves round up in scores, totals and cents', () => {
  assert.equal(rawScore(0.3, 0, 12.8), 23438) // exactly 2.34375; floating point gives 2.3437
  assert.equal(totalScore([1, 0], [500, 500]), 1) // 0.00005
  assert.equal(totalScore([1, 0], [499, 501]), 0)
  assert.equal(payoutCents(50000, 560010), 28001) // $280.005
  assert.equal(payoutCents(50000, 560009), 28000)
})

test('the distance between two typed figures is exact, in either order', () => {
  assert.deepEqual(
    [distance(4.6, 4.5), distance(108, 110), distance(-0.3, 0.1), distance(100, 100)],
    [0.1, 2, 0.4, 0],
  )
})

test('lower is better, below baseline, and very small or large figures', () => {
  assert.equal(rawScore(7, 10, 6), 750_000)
  assert.equal(rawScore(12, 10, 6), -500_000)
  assert.equal(rawScore(0, -5, 5), 500_000)
  assert.equal(rawScore(2e-7, 1e-7, 3e-7), 500_000)
  assert.equal(rawScore(2e21, 1e21, 3e21), 500_000)
  assert.equal(payoutCents(900_719_925_474_099, 10_000_000), 9_007_199_254_740_990)
})

test('figures that make no sense are refused instead of giving a wrong number', () => {
  assert.throws(() => rawScore(5, 5, 5), RangeError)
  assert.throws(() => rawScore(Number.NaN, 0, 1), SyntaxError)
  assert.throws(() => totalScore([1], [27.5]), RangeError)
  assert.throws(() => totalScore([1, 1], [1000]), TypeError)
})

// `check` runs 100,000. After changing the maths, run it with PAYOUT_CASES=1000000 (about 10 seconds).
const cases = Number(process.env.PAYOUT_CASES ?? 100_000)

test(`${cases} random payouts match the exact one and the one worked out from the screen`, () => {
  let seed = 20261226
  // mulberry32: small, seeded, the same on every run
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const whole = (from: number, to: number) => from + Math.floor(random() * (to - from + 1))

  let scoreTies = 0
  let centTies = 0
  for (let team = 0; team < cases / 50; team++) {
    // Two to five measures on whole numbers of 1, 0.1 or 0.01, half of them on ranges that cause ties.
    const count = whole(2, 5)
    const cuts = Array.from({ length: count - 1 }, () => whole(0, FULL_WEIGHT)).sort(
      (a, b) => a - b,
    )
    const start = [...cuts, FULL_WEIGHT].map((cut, i) => cut - (cuts[i - 1] ?? 0))
    const first = moveWeight({ weights: start }, whole(0, count - 1), whole(0, FULL_WEIGHT))
    const moved = moveWeight(first, whole(0, count - 1), whole(0, FULL_WEIGHT)).weights
    const scales = start.map(() => {
      const size = random() < 0.5 ? 2 ** whole(3, 9) : whole(1, 5000)
      const baseline = whole(0, 20_000)
      return { baseline, range: random() < 0.3 ? -size : size, places: 10 ** whole(0, 2) }
    })
    const cap = whole(100, 150)
    const bonus = random() < 0.7 ? whole(0, 400) * 2500 : whole(0, 5_000_000)

    for (let person = 0; person < 50; person++) {
      const scores = scales.map(({ baseline, range, places }) => {
        const above = Math.round(range * (random() * 1.7 - 0.1))
        const raw = rawScore(
          (baseline + above) / places,
          baseline / places,
          (baseline + range) / places,
        )
        // Lower is better makes both negative. Flip both, so the bottom is always positive.
        const top = BigInt(above) * BigInt(Math.sign(range)) * 100n * BigInt(SCORE_UNITS)
        const bottom = BigInt(Math.abs(range))
        if (top >= 0n && !isNearest(raw, top, bottom)) assert.fail(`${above} / ${range}: ${raw}`)
        if (top < 0n && raw > 0) assert.fail(`${above} / ${range} is below baseline: ${raw}`)
        if ((2n * top) % bottom === 0n && top % bottom !== 0n) scoreTies++
        return limit(raw, cap)
      })
      const sum = scores.reduce((t, score, i) => t + BigInt(score) * BigInt(moved[i]), 0n)
      const total = totalScore(scores, moved)
      const cents = payoutCents(bonus, total)
      const exact = BigInt(bonus) * BigInt(total)
      const hand = byHand(scores.map(shownScore), moved.map(shownWeight), shownMoney(bonus))
      if (exact % 1_000_000n === 500_000n) centTies++
      const agrees =
        isNearest(total, sum, 1000n) &&
        isNearest(cents, exact, 1_000_000n) &&
        read(shownScore(total), 4) === hand.total &&
        read(shownMoney(cents), 2) === hand.cents
      if (!agrees) assert.fail(`${JSON.stringify({ scores, moved, bonus, total, cents })}`)
    }
  }
  assert.ok(
    scoreTies > cases / 1000 && centTies > cases / 1000,
    `too few ties: ${scoreTies}, ${centTies}`,
  )
})

test('halfway between two figures is as on paper', () => {
  assert.equal(halfway(108, 112), 110)
  assert.equal(halfway(1.1, 2.2), 1.65) // (1.1 + 2.2) / 2 is 1.6500000000000001
  assert.equal(halfway(-3, 4), 0.5)
  assert.equal(halfway(4.35, 4.35), 4.35)
})
