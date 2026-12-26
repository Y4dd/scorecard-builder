import type { Measure, Performer, Plan, Scenario } from '../types.ts'
import { actualPayout } from './payout.ts'
import { SCORE_UNITS, toScoreUnits } from './rounding.ts'
import { FULL_WEIGHT } from './weights.ts'

/** What is wrong and where. The words for each are in src/copy/validate.ts. */
export interface Problem {
  code:
    | 'noName'
    | 'nameTwice'
    | 'csvName'
    | 'idTwice'
    | 'weightTotal'
    | 'weight'
    | 'goalIsBaseline'
    | 'measureCap'
    | 'periods'
    | 'planCap'
    | 'minimumBelowZero'
    | 'minimumAboveCap'
    | 'decimals'
    | 'notANumber'
    | 'money'
    | 'noMeasure'
    | 'twoResults'
    | 'strayResult'
    | 'noPlan'
    | 'samePlan'
  /** Where to show it: a field of the measure, person or plan named below. With none, it is the team's. */
  field:
    | 'id'
    | 'name'
    | 'weight'
    | 'baseline'
    | 'goal'
    | 'cap'
    | 'baselinePeriods'
    | 'bonus'
    | 'result'
    | 'measure'
    | 'threshold'
    | 'payout'
    | 'minimum'
    | 'actualPayout'
    | 'comparedPlan'
  measure?: Measure
  plan?: Plan
  performer?: Performer
  /** For weightTotal. */
  totalTenths?: number
  /** For comparedPlan: the first plan of the pair, or the second. */
  place?: 0 | 1
}

/** The columns a CSV file of a team can have besides one per measure. */
export const csvColumns: readonly string[] = ['name', 'role', 'bonus_opportunity', 'actual_payout']

/** Two names with the same key count as one name. Letter case and spaces that don't show don't matter. */
export const nameKey = (name: string) => name.normalize().trim().replace(/\s+/g, ' ').toLowerCase()

const isMoney = (cents: number) => Number.isSafeInteger(cents) && cents >= 0
// Ask only about a finite number: toScoreUnits throws on NaN and Infinity.
const fitsScore = (points: number) => toScoreUnits(points) / SCORE_UNITS === points

const moreThanOnce = (values: string[]) =>
  new Set(values.filter((value, i) => values.indexOf(value) < i))

/**
 * Everything that would stop a comparison or make it wrong. A figure that isn't a number yet is NaN.
 * Only a scenario without problems is saved.
 */
export function validate(scenario: Scenario): Problem[] {
  const { measures, performers, results, plans, comparePlanIds } = scenario
  const problems: Problem[] = []
  const add = (problem: Problem) => problems.push(problem)

  function checkNames<T extends { id: string; name: string }>(
    items: T[],
    whose: (item: T) => Pick<Problem, 'measure' | 'performer' | 'plan'>,
  ) {
    const names = moreThanOnce(items.map(({ name }) => nameKey(name)))
    const ids = moreThanOnce(items.map(({ id }) => id))
    for (const item of items) {
      const key = nameKey(item.name)
      if (key === '') add({ code: 'noName', field: 'name', ...whose(item) })
      // Each one with that name, because any of them may be the one just typed.
      else if (names.has(key)) add({ code: 'nameTwice', field: 'name', ...whose(item) })
      if (ids.has(item.id)) add({ code: 'idTwice', field: 'id', ...whose(item) })
    }
  }

  if (nameKey(scenario.name) === '') add({ code: 'noName', field: 'name' })

  checkNames(measures, (measure) => ({ measure }))
  for (const measure of measures) {
    const { name, baseline, goal, weightTenths, cap, baselinePeriods } = measure
    if (csvColumns.includes(nameKey(name))) add({ code: 'csvName', field: 'name', measure })
    if (!Number.isFinite(baseline)) add({ code: 'notANumber', field: 'baseline', measure })
    if (!Number.isFinite(goal)) add({ code: 'notANumber', field: 'goal', measure })
    if (baseline === goal) add({ code: 'goalIsBaseline', field: 'goal', measure })
    if (!Number.isInteger(weightTenths) || weightTenths < 0 || weightTenths > FULL_WEIGHT) {
      add({ code: 'weight', field: 'weight', measure })
    }
    if (!Number.isFinite(cap)) add({ code: 'notANumber', field: 'cap', measure })
    else if (cap < 100) add({ code: 'measureCap', field: 'cap', measure })
    else if (!fitsScore(cap)) add({ code: 'decimals', field: 'cap', measure })
    if (
      baselinePeriods !== null &&
      (!Number.isSafeInteger(baselinePeriods) || baselinePeriods < 1)
    ) {
      add({ code: 'periods', field: 'baselinePeriods', measure })
    }
  }
  // A total of weights that are wrong in themselves would only confuse.
  const totalTenths = measures.reduce((sum, measure) => sum + measure.weightTenths, 0)
  if (totalTenths !== FULL_WEIGHT && !problems.some(({ code }) => code === 'weight')) {
    add({ code: 'weightTotal', field: 'weight', totalTenths })
  }

  checkNames(performers, (performer) => ({ performer }))
  for (const performer of performers) {
    if (!isMoney(performer.bonusOpportunityCents)) {
      add({ code: 'money', field: 'bonus', performer })
    }
  }

  const seen = new Set<string>()
  for (const { performerId, measureId, value } of results) {
    const performer = performers.find(({ id }) => id === performerId)
    const measure = measures.find(({ id }) => id === measureId)
    const where = { field: 'result', performer, measure } as const
    const cell = JSON.stringify([performerId, measureId])
    if (!performer || !measure) add({ code: 'strayResult', ...where })
    else if (seen.has(cell)) add({ code: 'twoResults', ...where })
    if (!Number.isFinite(value)) add({ code: 'notANumber', ...where })
    seen.add(cell)
  }

  checkNames(plans, (plan) => ({ plan }))
  for (const plan of plans) {
    if (plan.type === 'threshold') {
      if (!measures.some(({ id }) => id === plan.measureId)) {
        add({ code: 'noMeasure', field: 'measure', plan })
      }
      if (!Number.isFinite(plan.threshold)) add({ code: 'notANumber', field: 'threshold', plan })
      if (!isMoney(plan.payoutCents)) add({ code: 'money', field: 'payout', plan })
    } else if (plan.type === 'scorecard') {
      const { minScore, capPercent } = plan
      if (!Number.isFinite(capPercent)) add({ code: 'notANumber', field: 'cap', plan })
      else if (capPercent < 0) add({ code: 'planCap', field: 'cap', plan })
      else if (!fitsScore(capPercent)) add({ code: 'decimals', field: 'cap', plan })
      if (minScore === null) continue
      if (!Number.isFinite(minScore)) add({ code: 'notANumber', field: 'minimum', plan })
      else if (minScore < 0) add({ code: 'minimumBelowZero', field: 'minimum', plan })
      else if (!fitsScore(minScore)) add({ code: 'decimals', field: 'minimum', plan })
      // Any minimum is above a cap below 0, and the cap already has a message then.
      else if (capPercent >= 0 && minScore > capPercent) {
        add({ code: 'minimumAboveCap', field: 'minimum', plan })
      }
    } else {
      for (const performer of performers) {
        const cents = actualPayout(plan, performer)
        if (cents !== null && !isMoney(cents)) {
          add({ code: 'money', field: 'actualPayout', plan, performer })
        }
      }
    }
  }

  for (const place of [0, 1] as const) {
    const where = { field: 'comparedPlan', place } as const
    if (!plans.some(({ id }) => id === comparePlanIds[place])) add({ code: 'noPlan', ...where })
    else if (place === 1 && comparePlanIds[0] === comparePlanIds[1]) {
      add({ code: 'samePlan', ...where })
    }
  }
  return problems
}
