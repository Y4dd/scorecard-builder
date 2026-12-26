import type { Measure, Scenario, ThresholdPlan } from '../types.ts'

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

/** The team without a measure and its results. Only for one that no plan needs (`plansOn`). */
export const withoutMeasure = (scenario: Scenario, measureId: string): Scenario => ({
  ...scenario,
  measures: scenario.measures.filter(({ id }) => id !== measureId),
  results: scenario.results.filter((result) => result.measureId !== measureId),
})
