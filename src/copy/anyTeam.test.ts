// Compares and words a few hundred made-up teams that validate() accepts, so that nothing holds only for
// the sample. The same numbers come out on every run, and a failure names its team's number.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { biggestChange, compare } from '../logic/compare.ts'
import { higherIsBetter } from '../logic/score.ts'
import { validate } from '../logic/validate.ts'
import { FULL_WEIGHT, moveWeight } from '../logic/weights.ts'
import type { Measure, Performer, Plan, Scenario } from '../types.ts'
import {
  compareCopy,
  highScoreMark,
  largestLossReason,
  leftOutLines,
  money,
  nearMissMark,
  planRule,
  volumeWarning,
} from './compare.ts'
import { periodInFull, shortLossReason } from './summary.ts'
import type { Words } from './terms.ts'
import { weightsCopy } from './weights.ts'
import { lossReason, paySum, resultLine, scoreSum, totalSum } from './working.ts'

const TEAMS = 1000

// No digits in a name, so that every figure in a sentence is the tool's own.
const MEASURES = [
  'Revenue',
  'Minutes per call',
  'Net promoter score',
  'Errors, per “batch”',
  'Übergabe',
]
const PEOPLE = [
  'Ann Lee',
  'Bo',
  'María José de la Fuente y Álvarez-Montalbán',
  'O’Neill, Pat',
  '李雷',
]

/** Mulberry32: numbers from 0 up to 1 that look random and are the same for the same seed. */
function numbers(seed: number) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), state | 1)
    t = (t + Math.imul(t ^ (t >>> 7), t | 61)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}

function anyTeam(seed: number): Scenario {
  const next = numbers(seed)
  const whole = (from: number, to: number) => from + Math.floor(next() * (to - from + 1))
  const pick = <T>(items: readonly T[]) => items[whole(0, items.length - 1)]
  const chance = (share: number) => next() < share

  const scale = MEASURES.map(() => pick([0.1, 1, 1000]))
  // As typed: 4.6, and never 4.6000000000000005.
  const typed = (steps: number, m: number) => Number((steps * scale[m]).toFixed(1))
  const measures = MEASURES.slice(0, whole(1, 5)).map((name, m): Measure => {
    const baseline = whole(-20, 100)
    const goal = baseline + whole(1, 60) * pick([1, -1])
    return {
      id: `m${m}`,
      name,
      unit: '',
      baseline: typed(baseline, m),
      goal: typed(goal, m),
      weightTenths: 0,
      cap: pick([100, 120, 150.25]),
      countsVolume: chance(0.5),
      baselineSource: '',
      baselinePeriods: null,
    }
  })
  for (let left = FULL_WEIGHT; left > 0; ) {
    const share = Math.min(left, whole(1, FULL_WEIGHT))
    pick(measures).weightTenths += share
    left -= share
  }

  const oneBonus = chance(0.5)
  const performers = Array.from({ length: pick([0, 1, 2, 5, 12, 30]) }, (_, p): Performer => {
    const name = `${PEOPLE[p % PEOPLE.length]}${' Jr.'.repeat(p / PEOPLE.length)}`
    const bonusOpportunityCents = oneBonus ? 150_000 : pick([0, 50_000, 123_456])
    return { id: `p${p}`, name, role: '', bonusOpportunityCents }
  })
  const missing = pick([0, 0, 0.1, 1])
  // Some teams have few different results, so that people are level.
  const spread = pick([2, 15, 90])
  const results = performers.flatMap(({ id }) =>
    measures.flatMap((measure, m) => {
      const value = typed(whole(-spread, spread) + Math.round(measure.baseline / scale[m]), m)
      return chance(missing) ? [] : [{ performerId: id, measureId: measure.id, value }]
    }),
  )

  const plans = ['Now', 'Next'].map((name, i): Plan => {
    const id = `plan-${i}`
    const type = pick(['threshold', 'scorecard', 'actual'] as const)
    if (type === 'threshold') {
      const m = whole(0, measures.length - 1)
      const { baseline, goal } = measures[m]
      const threshold = pick([baseline, goal, Number(((baseline + goal) / 2).toFixed(2))])
      const payoutCents = pick([0, 50_000, 99_999])
      return { id, name, type, measureId: `m${m}`, threshold, payoutCents }
    }
    if (type === 'scorecard') {
      const capPercent = pick([0, 80, 100, 120, 1000])
      const minScore = pick([null, 0, 12.5, 50, 80].filter((min) => (min ?? 0) <= capPercent))
      return { id, name, type, minScore, capPercent }
    }
    const blank = pick([0, 0.1])
    const paid = performers.map((one) => [one.id, chance(blank) ? null : pick([0, 30_000, 98_765])])
    return { id, name, type, payoutsCents: Object.fromEntries(paid) }
  })

  return {
    schemaVersion: 1,
    name: 'Night shift',
    period: pick(['June to August', 'Q3 2026', '']),
    measures,
    performers,
    results,
    plans,
    comparePlanIds: ['plan-0', 'plan-1'],
    updatedAt: '2026-12-26T00:00:00.000Z',
  }
}

const said = (words: Words | null) =>
  words?.map((part) => (typeof part === 'string' ? part : part[1])).join('') ?? ''

/** The figures in a sum, as a reader would type them into a calculator. */
const figures = (text: string) =>
  (text.replaceAll(',', '').match(/−?\d+(\.\d+)?/g) ?? []).map((one) =>
    Number(one.replace('−', '-')),
  )
const near = (a: number, b: number, within: number, text: string) =>
  assert.ok(Math.abs(a - b) <= within + Math.abs(b) * 1e-9, `${text}: ${a} is not ${b}`)

test(`${TEAMS} made-up teams are compared and worded, before and after a move`, () => {
  const seen = new Map<string, number>()
  const count = (what: string, times: number | boolean = 1) =>
    seen.set(what, (seen.get(what) ?? 0) + Number(times))

  for (let seed = 1; seed <= TEAMS; seed++) {
    const team = anyTeam(seed)
    const { measures, performers, plans } = team
    const of = `team ${seed}`
    assert.deepEqual(validate(team), [], of)

    const start = measures.map((measure) => measure.weightTenths)
    const at = compare(team, start)
    const moved = moveWeight({ weights: start }, seed % measures.length, (seed * 70) % 1001).weights
    count(plans.map(({ type }) => type).join(' then '))
    count('one measure', measures.length === 1)
    count('nobody compared', performers.length > 0 && at.people.length === 0)

    for (const weights of [start, moved]) {
      const all = compare(team, weights)
      const { people, leftOut, costs, counts, largestGains, largestLosses } = all
      const period = compareCopy.period(team, false)
      const biggest = biggestChange(at, all)
      const volume = all.plans.filter((_, i) => all.volumeOnly[i]).map(({ name }) => name)
      const texts = [
        compareCopy.lead(all.plans, team, period),
        compareCopy.lead(all.plans, team, periodInFull(team.period)),
        compareCopy.table(period),
        ...all.plans.map((plan) => said(planRule(plan, team))),
        ...(volume.length > 0 ? [volumeWarning(volume)] : []),
        biggest.length > 0 ? weightsCopy.changed(biggest).join('') : '',
      ]

      assert.equal(people.length + leftOut.length, performers.length, of)
      assert.equal(counts.gain + counts.lose + counts.same, people.length, of)
      for (const i of [0, 1] as const) {
        assert.equal(
          costs[i],
          people.reduce((sum, { payouts }) => sum + payouts[i], 0),
          of,
        )
        const highest = Math.max(0, ...people.map(({ payouts }) => payouts[i]))
        assert.ok(highest <= all.mostCents, `${of}: a bar runs off the chart`)
      }

      const why = said(largestLossReason(largestLosses, all.plans))
      assert.equal(why !== '', counts.lose > 0, of)
      if (largestGains.length > 0) texts.push(compareCopy.largestGain(largestGains).join(''))
      if (why) texts.push(compareCopy.largestLoss(largestLosses).join(''), why)
      count('several lose the most', largestLosses.length > 1)
      count('several change the most', biggest.length > 1)
      const lines = leftOutLines(leftOut)
      texts.push(...lines)
      for (const { performer, missing, unpaid } of leftOut) {
        assert.ok(missing.length + unpaid.length > 0, of)
        assert.ok(
          lines.some((line) => line.includes(performer.name)),
          of,
        )
        count('a result missing', missing.length > 0)
        count('no actual payout', unpaid.length > 0)
      }

      for (const person of people) {
        const reason = lossReason(person, all.plans, weights)
        assert.equal(reason !== null, person.difference < 0, of)
        if (reason) texts.push(reason.heading, reason.text)
        const short = shortLossReason(person, all.plans, weights)
        assert.equal(short !== null, person.difference < 0, of)
        if (short) texts.push(short)
        texts.push(...person.nearMisses.map((miss) => nearMissMark(miss, person, all.plans)))
        count('near-miss', person.nearMisses.length)
        if (person.highScorerWhoLoses) texts.push(highScoreMark(person, all.plans))
        count('high score, lower pay', person.highScorerWhoLoses)

        for (const result of person.scores) {
          const sum = scoreSum(result)
          texts.push(resultLine(result), sum)
          const [a, b, c, d, hundred, raw] = figures(sum)
          near(((a - b) / (c - d)) * hundred, raw, 0.00005, `${of}, ${sum}`)
          const way = higherIsBetter(result.measure) ? 'higher' : 'lower'
          count(`${way} is better, ${result.belowBaseline ? 'short of the baseline' : 'scored'}`)
          count(`${way} is better, capped`, result.capped)
        }
        const sum = totalSum(person, weights)
        const parts = figures(sum)
        const total = parts.pop() ?? Number.NaN
        const products = parts.map((score, i) => (i % 2 === 0 ? (score * parts[i + 1]) / 100 : 0))
        near(
          products.reduce((x, y) => x + y),
          total,
          0.00005,
          `${of}, ${sum}`,
        )
        for (const i of [0, 1] as const) {
          const pay = paySum(person, all.plans, i)
          texts.push(pay)
          assert.ok(pay.includes(money(person.payouts[i])), `${of}, ${pay}`)
          if (!pay.includes('×')) continue
          const [bonus, percent, amount] = figures(pay).slice(-3)
          near((bonus * percent) / 100, amount, 0.005, `${of}, ${pay}`)
        }
      }

      for (const text of texts) {
        // An ordinary hyphen in place of a minus sign, a gap where a word is missing, a second period
        // after "Jr.", or a figure or a name that isn't there.
        const wrong =
          /undefined|null|NaN|Infinity|\[object|(^|[\s($])-\d|\s\s|\.\.|last quarter|invented/
        assert.doesNotMatch(text, wrong, of)
      }
    }
  }

  const types = ['threshold', 'scorecard', 'actual']
  const cases = [
    ...types.flatMap((one) => types.map((two) => `${one} then ${two}`)),
    'one measure',
    ...['higher', 'lower'].flatMap((way) =>
      ['short of the baseline', 'scored', 'capped'].map((one) => `${way} is better, ${one}`),
    ),
    'a result missing',
    'no actual payout',
    'nobody compared',
    'several lose the most',
    'several change the most',
    'near-miss',
    'high score, lower pay',
  ]
  for (const one of cases) assert.ok((seen.get(one) ?? 0) >= 10, `too few: ${one}`)
})
