import { sampleScenario } from '../data/sampleScenario.ts'
import type { Measure, Scenario, ThresholdPlan } from '../types.ts'
import { halfway } from './rounding.ts'
import { isBelowBaseline } from './score.ts'
import { WEIGHT_UNITS } from './weights.ts'

/** How many measures a scorecard should have, and the least weight worth having, in weight units. This
 * tool's own conventions (docs/evidence.md). A team that breaks them is saved all the same. */
export const FEWEST_MEASURES = 2
export const MOST_MEASURES = 5
export const SMALL_WEIGHT = 10 * WEIGHT_UNITS

/** Not one like 3.33%, which can't be used and has its own error. */
export const hasSmallWeight = ({ weightTenths }: Measure) =>
  Number.isInteger(weightTenths) && weightTenths > 0 && weightTenths < SMALL_WEIGHT

/** A baseline and a goal that a score can be worked out from. */
export const hasDirection = ({ baseline, goal }: Measure) =>
  Number.isFinite(baseline) && Number.isFinite(goal) && baseline !== goal

/** A new measure counts for nothing until it gets a weight. Its figures are still to be typed. */
export const newMeasure = (id: string): Measure => ({
  id,
  name: '',
  unit: '',
  baseline: Number.NaN,
  goal: Number.NaN,
  weightTenths: 0,
  cap: 120,
  countsVolume: false,
  baselineSource: '',
  baselinePeriods: null,
})

/** The plans that would have nothing left to pay on without this measure. */
export const plansOn = ({ plans }: Scenario, measureId: string) =>
  plans.filter(
    (plan): plan is ThresholdPlan => plan.type === 'threshold' && plan.measureId === measureId,
  )

export const resultsOf = ({ results }: Scenario, measureId: string) =>
  results.filter((result) => result.measureId === measureId)

/**
 * What the team reached on a measure, to set its baseline and goal by, how many results fall short of the
 * baseline, and whether all of them are still the sample's. Null while there are none.
 */
export function spread(scenario: Scenario, measure: Measure) {
  // One that is being typed isn't a number yet.
  const results = resultsOf(scenario, measure.id).filter(({ value }) => Number.isFinite(value))
  const values = results.map(({ value }) => value).sort((a, b) => a - b)
  if (values.length === 0) return null
  const half = values.length / 2
  return {
    count: values.length,
    lowest: values[0],
    middle: halfway(values[Math.ceil(half) - 1], values[Math.floor(half)]),
    highest: values[values.length - 1],
    short: hasDirection(measure)
      ? values.filter((value) => isBelowBaseline(value, measure)).length
      : null,
    // All, because one of the team's own can equal the sample's.
    // shortcut: with one result left, that still happens, ask for all of a person's if anyone meets it
    theirs: results.every(({ performerId, value }) =>
      resultsOf(sampleScenario, measure.id).some(
        (one) => one.performerId === performerId && one.value === value,
      ),
    ),
  }
}

/** The team without a measure and its results. Only for one that no plan needs (`plansOn`). */
export const withoutMeasure = (scenario: Scenario, measureId: string): Scenario => ({
  ...scenario,
  measures: scenario.measures.filter(({ id }) => id !== measureId),
  results: scenario.results.filter((result) => result.measureId !== measureId),
})
