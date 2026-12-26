// The core types (docs/architecture.md). How weights, scores and money are held: src/logic/weights.ts
// and src/logic/rounding.ts.

export interface Measure {
  id: string
  name: string
  unit: string
  /** Scores 0. */
  baseline: number
  /** Scores 100. Above the baseline means higher is better, below it means lower is better. */
  goal: number
  /** Whole tenths of a percent. All the weights total 1000. */
  weightTenths: number
  /** The highest score allowed, 100 or more. */
  cap: number
  /** True when it counts "how much" rather than "how well". */
  countsVolume: boolean
  /** Where the baseline came from, and how many periods it rests on. */
  baselineSource: string
  baselinePeriods: number | null
}

export interface Performer {
  id: string
  name: string
  role: string
  bonusOpportunityCents: number
}

/** A person without a row for a measure is missing that result. */
export interface Result {
  performerId: string
  measureId: string
  value: number
}

export interface ThresholdPlan {
  id: string
  name: string
  type: 'threshold'
  measureId: string
  threshold: number
  payoutCents: number
}

export interface ScorecardPlan {
  id: string
  name: string
  type: 'scorecard'
  minScore: number | null
  capPercent: number
}

/** What was really paid last period, typed in or imported. No rule to apply. */
export interface ActualPlan {
  id: string
  name: string
  type: 'actual'
  /** By performer id. Null or absent means blank. */
  payoutsCents: Record<string, number | null>
}

export type Plan = ThresholdPlan | ScorecardPlan | ActualPlan

export interface Scenario {
  schemaVersion: number
  name: string
  /** Such as "2026-Q4". */
  period: string
  measures: Measure[]
  performers: Performer[]
  results: Result[]
  plans: Plan[]
  comparePlanIds: [string, string]
  updatedAt: string
}
