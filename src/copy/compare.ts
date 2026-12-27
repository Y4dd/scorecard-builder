import {
  type Comparison,
  type LeftOut,
  NEAR,
  type NearMiss,
  type PayRule,
  type PersonComparison,
} from '../logic/compare.ts'
import { SCORE_UNITS } from '../logic/rounding.ts'
import { higherIsBetter } from '../logic/score.ts'
import { WEIGHT_UNITS } from '../logic/weights.ts'
import type { Plan, Scenario } from '../types.ts'
import type { Words } from './terms.ts'

// Every word on the Compare screen, and how its figures are written.

const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const signedDollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  signDisplay: 'exceptZero',
})
const compactDollars = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumSignificantDigits: 3,
})

export const money = (cents: number) => dollars.format(cents / 100)
/** Without the cents when there are none. */
export const shortMoney = (cents: number) => money(cents).replace('.00', '')
/** With a true minus sign, as the sample table in docs/decisions/kickoff.md writes a loss. */
export const change = (cents: number) => signedDollars.format(cents / 100).replace('-', '−')

const figures = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 21 })
/** A figure as it was typed, with every digit it has, and a true minus sign. */
// Plus 0, because a typed "-0" would keep its sign.
export const figure = (value: number) => figures.format(value + 0).replace('-', '−')
export const score = (units: number) => figure(units / SCORE_UNITS)
/** Along the chart's scale, where a large amount has little room: $15K. */
export const scaleMoney = (cents: number, mostCents: number) =>
  mostCents < 1_000_000 ? shortMoney(cents) : compactDollars.format(cents / 100)
export const weight = (units: number) => `${units / WEIGHT_UNITS}%`

const quarters = ['first', 'second', 'third', 'fourth']

/** "2026-Q3" is the third quarter of 2026. */
export function quarterOf(period: string) {
  const [, year, quarter] = /^(\d{4})-Q([1-4])$/.exec(period.trim()) ?? []
  return year && `${quarters[Number(quarter) - 1]} quarter of ${year}`
}

/** The period in a sentence. One that isn't a quarter is as it was typed. */
export function periodInFull(period: string) {
  const quarter = quarterOf(period)
  return quarter ? `the ${quarter}` : period.trim() || 'this period'
}

/** An actual payout is in the past: there is no rule that would pay it again. */
export const pays = ({ type }: Plan) => (type === 'actual' ? 'paid' : 'pays')

/** What a plan pays, in words. Nothing while a name, a measure or a figure it needs is still missing. */
export function planRule(plan: Plan, { measures, performers }: Scenario): Words {
  if (plan.name.trim() === '') return []
  const missingAny = (...typed: number[]) => !typed.every(Number.isFinite)
  if (plan.type === 'threshold') {
    const measure = measures.find(({ id }) => id === plan.measureId)
    if (!measure || measure.name.trim() === '') return []
    const { baseline, goal } = measure
    if (missingAny(plan.threshold, plan.payoutCents, baseline, goal) || baseline === goal) return []
    const [reaching, missing] = higherIsBetter(measure) ? ['more', 'below'] : ['less', 'above']
    return [
      `${plan.name} pays ${shortMoney(plan.payoutCents)} when ${measure.name} is ${figure(plan.threshold)} or ${reaching}, and nothing ${missing} that.`,
    ]
  }
  if (plan.type === 'scorecard') {
    const [bonus, ...others] = new Set(performers.map((one) => one.bonusOpportunityCents))
    const one = bonus !== undefined && others.length === 0
    if (missingAny(plan.capPercent, plan.minScore ?? 0, one ? bonus : 0)) return []
    const cap = figure(plan.capPercent)
    // No total is under a minimum of 0, so that is the same as having none.
    const minimum: Words = plan.minScore
      ? [', and nothing below a ', ['minimum', 'minimum'], ` of ${figure(plan.minScore)}.`]
      : ['.']
    return [
      `${plan.name} pays the `,
      ['totalScore', 'total score'],
      ` as a percentage of ${one ? shortMoney(bonus) : 'each person’s bonus opportunity'}, up to ${/^(8|1[18]\b)/.test(cap) ? 'an' : 'a'} ${cap}% `,
      ['cap', 'cap'],
      ...minimum,
    ]
  }
  return [`${plan.name} is what each person was paid, as entered.`]
}

// The marks state results and rules, never anything about the person.

/** What was missed, and what the plan pays there. It may be $0.00, so it is never called a loss. */
export function nearMissMark(
  { plan: i, points, wouldPayCents }: NearMiss,
  { total, rules }: PersonComparison,
  plans: Comparison['plans'],
) {
  const plan = plans[i]
  const rule = rules[i]
  if (plan.type === 'threshold' && rule.type === 'threshold') {
    const { measure, value } = rule.result
    const side = higherIsBetter(measure) ? 'below' : 'above'
    return `Near-miss under ${plan.name}: ${measure.name} at ${figure(value)} is ${figure(rule.shortBy)} ${side} the ${figure(plan.threshold)} that pays ${money(wouldPayCents)}.`
  }
  if (plan.type === 'scorecard' && plan.minScore !== null) {
    return `Near-miss under ${plan.name}: a total score of ${score(total)} is ${score(points)} below the minimum of ${figure(plan.minScore)}. Without the minimum, it would pay ${money(wouldPayCents)}.`
  }
  throw new Error('A plan of actual payouts has no line to miss')
}

export const highScoreMark = (
  { total, difference }: PersonComparison,
  plans: Comparison['plans'],
) =>
  `High total score, lower pay: ${score(total)} is among the team’s highest, and ${plans[1].name} ${pays(plans[1])} ${money(-difference)} less.`

/** For plans that pay on nothing but measures of "how much". Its study is Hong 2018 in docs/evidence.md. */
export const volumeWarning = (plans: readonly string[]) =>
  `${plans.join(' and ')} ${plans.length === 1 ? 'pays' : 'pay'} only for how much gets done, not how well. That can pull effort away from quality, though not always:`

/** A line of its own, in three parts. Where it is too long, the middle one, a name, is cut short. */
export type NamedLine = readonly [before: string, name: string, after: string]

const largest = (what: string, [first, ...level]: readonly PersonComparison[]): NamedLine => {
  const amount = change(first.difference)
  return level.length > 0
    ? [what, `${level.length + 1}\u00a0people`, `, ${amount} each`] // never on two lines
    : [what, first.performer.name, `, ${amount}`]
}

export const list = new Intl.ListFormat('en-US')
export const day = new Intl.DateTimeFormat('en-US', { dateStyle: 'long' })

/** With a period at the end, unless a name there has brought its own, such as "Dana Lee Jr." */
export function sentence(text: string) {
  const words = text.trimEnd()
  return /[.!?]$/.test(words) ? words : `${words}.`
}

/** What is missing for people who are left out, with everyone it is missing for. */
export function leftOutLines(leftOut: readonly LeftOut[]) {
  const lines = new Map<string, string[]>()
  for (const { performer, missing, unpaid } of leftOut) {
    const names = (items: readonly { name: string }[]) => list.format(items.map(({ name }) => name))
    const what = [
      ...(missing.length > 0 ? [`no result for ${names(missing)}`] : []),
      ...(unpaid.length > 0 ? [`no amount entered for ${names(unpaid)}`] : []),
    ].join(', and ')
    lines.set(what, [...(lines.get(what) ?? []), performer.name])
  }
  return [...lines].map(([what, names]) =>
    sentence(`${what[0].toUpperCase()}${what.slice(1)}: ${list.format(names)}`),
  )
}

/** What kind of plan it is, for someone who has never seen it. planRule says what it pays. */
const kind = (plan: Plan, { measures }: Scenario) => {
  if (plan.type === 'threshold') {
    return `a bonus on ${measures.find(({ id }) => id === plan.measureId)?.name} alone`
  }
  if (plan.type === 'actual') return 'what was paid'
  // The team's own weights, not the sliders', or this line above them could change as they move.
  const count = measures.filter(({ weightTenths }) => weightTenths > 0).length
  return `a scorecard of ${count} ${count === 1 ? 'measure' : 'measures'}`
}

/** Which way a plan came to what it pays someone. */
const outcome = (rule: PayRule) => {
  if (rule.type === 'actual') return 'entered'
  if (rule.type === 'threshold') return rule.reached ? 'reached' : 'missed'
  if (rule.belowMinimum) return 'underMinimum'
  return rule.atPlanCap ? 'atCap' : 'byScore'
}

/** Why the second plan pays the largest losers what it does. Their working has the whole reason. It
 * must stay short, because it stands above the sliders in a narrow column. */
export function largestLossReason(
  people: readonly PersonComparison[],
  [, plan]: Comparison['plans'],
): Words | null {
  if (people.length === 0) return null
  const [{ performer, total, payouts, rules }, ...level] = people
  const rule = rules[1]
  const one = level.length === 0
  const way = outcome(rule)
  if (level.some((person) => outcome(person.rules[1]) !== way))
    return ['Not all for the same reason']

  if (plan.type === 'actual') {
    return [one ? `Paid ${shortMoney(payouts[1])}, as entered` : 'Each was paid the amount entered']
  }
  if (plan.type === 'threshold' && rule.type === 'threshold') {
    const higher = higherIsBetter(rule.result.measure)
    const line = figure(plan.threshold)
    const amount = shortMoney(payouts[1])
    if (rule.reached) {
      const reaching = `${line} or ${higher ? 'more' : 'less'}`
      return [
        one
          ? `Result ${figure(rule.result.value)}: ${reaching} pays ${amount}`
          : `Results of ${reaching} pay ${amount}`,
      ]
    }
    const missing = `${higher ? 'under' : 'over'} ${line}`
    return [
      one ? `Result ${figure(rule.result.value)}: ${missing} pays $0` : `Results ${missing} pay $0`,
    ]
  }
  if (plan.type !== 'scorecard') return null // never: the rule is the plan's own

  if (way === 'underMinimum') {
    const minimum = figure(plan.minScore ?? 0)
    return one
      ? [['totalScore', 'Total score'], ` ${score(total)}: under ${minimum} pays $0`]
      : [['totalScore', 'Total scores'], ` under ${minimum} pay $0`]
  }
  const cents = performer.bonusOpportunityCents
  const oneBonus = level.every((person) => person.performer.bonusOpportunityCents === cents)
  const bonus = oneBonus ? shortMoney(cents) : 'each bonus'
  const cap = figure(plan.capPercent)
  if (level.every((person) => person.total === total)) {
    const percent = way === 'atCap' ? cap : score(total)
    return [['totalScore', 'Total score'], ` ${score(total)}: ${percent}% of ${bonus}`]
  }
  return way === 'atCap'
    ? [['totalScore', 'Total scores'], ` over ${cap}: ${cap}% of ${bonus}`]
    : ['Paid by each person’s ', ['totalScore', 'total score']]
}

/** With names hidden, each person is a number, in the order they were entered. */
export const hideNames = (scenario: Scenario): Scenario => ({
  ...scenario,
  performers: scenario.performers.map((one, i) => ({ ...one, name: compareCopy.numbered(i + 1) })),
})

export const compareCopy = {
  invented: ', all invented',
  notice:
    'This tool models pay plans. It doesn’t decide them: the decision, and any legal review, belongs to your organization. For hourly staff, a formula bonus can change overtime pay, so the total cost may be understated.',
  /** The period in a sentence. The sample's is "last quarter". */
  period: ({ period }: Scenario, isSample: boolean) =>
    isSample ? 'last quarter' : periodInFull(period),
  lead: ([first, second]: Comparison['plans'], scenario: Scenario, period: string) => {
    const [before, after] = [kind(first, scenario), kind(second, scenario)]
    const swap =
      before === after
        ? `${second.name} in place of ${first.name} (each ${after})`
        : `${after} (${second.name}) in place of ${before} (${first.name})`
    return `If ${period} repeated, with ${swap}:`
  },
  gain: (count: number) => (count === 1 ? '1 person gains' : `${count} people gain`),
  lose: (count: number) => (count === 1 ? '1 person loses' : `${count} people lose`),
  same: (count: number) => `${count} the same`,
  largestGain: (people: readonly PersonComparison[]) => largest('Largest gain: ', people),
  largestLoss: (people: readonly PersonComparison[]) => largest('Largest loss: ', people),
  leftOut: (count: number) =>
    `${count === 1 ? '1 person is' : `${count} people are`} left out of both plans and their costs.`,
  /** Before who is left out, while changes that may fill it in can't be saved. */
  without: 'Without your latest changes:',
  fillIn: 'Fill it in under People',
  nobody: 'Nobody can be compared yet, because something is missing for everyone.',
  noPeople: 'This team has no people yet.',
  addPeople: 'Add them under People',
  hideNames: 'Hide names',
  numbered: (place: number) => `Person ${place}`,
  replay: (period: string) => `If ${period} repeated`,
  atGoal: ['If everyone is at ', ['goal', 'goal']] satisfies Words,
  atMost: 'At most',
  noRule: 'No rule to apply',
  chart: 'Each person’s pay under both plans',
  table: (period: string) => `Payouts if ${period} repeated`,
  nothing: '$0 under both plans',
  volumeStudy: 'Hong et al., 2018',
  volumeSource: 'https://doi.org/10.1111/iere.12278',
  marks: `A near-miss is ${score(NEAR)} score points or less below a plan’s threshold or minimum. A high total score is one in the top quarter of the team, rounded up. Both limits are this tool’s own choices.`,
  swatches: 'The square beside a difference shows which plan pays that person more.',
  person: 'Person',
  total: 'Total score',
  difference: 'Difference',
  cost: 'Total cost',
}
