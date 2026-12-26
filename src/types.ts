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

// shortcut: no "actual payouts" plan yet, P1-T1 adds the type together with its payout code
export type Plan = ThresholdPlan | ScorecardPlan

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
