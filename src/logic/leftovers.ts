import { sampleScenario as sample } from '../data/sampleScenario.ts'
import type { Performer, Scenario } from '../types.ts'
import { resultOf } from './people.ts'

/**
 * What an own team still has of the sample it started as. A result with any of it isn't the team's own yet.
 *
 * For the measures it takes all of them, because a team can keep one on purpose. Of the plans it is the one
 * with a bonus on one measure, which stands for how the team is paid now: a scorecard's cap and minimum are
 * only a proposal, which a team can keep as well.
 */
export function leftovers(team: Scenario) {
  const { measures, performers, plans, comparePlanIds } = team
  return {
    measures: sample.measures.every((theirs) =>
      measures.some(
        ({ id, name, baseline, goal }) =>
          id === theirs.id &&
          name === theirs.name &&
          baseline === theirs.baseline &&
          goal === theirs.goal,
      ),
    ),
    people: performers.filter((one) => isTheirs(one, team)).length,
    plan: plans.find(
      (plan) =>
        plan.type === 'threshold' &&
        comparePlanIds.includes(plan.id) &&
        sample.plans.some(
          (theirs) =>
            theirs.type === 'threshold' &&
            plan.id === theirs.id &&
            plan.measureId === theirs.measureId &&
            plan.threshold === theirs.threshold &&
            plan.payoutCents === theirs.payoutCents,
        ),
    ),
  }
}

/** Somebody with the sample's name, or with another name typed over it and the sample's results. */
// shortcut: with one measure left, one real result equal to the sample's is taken for it, compare the bonus
// opportunity too if anyone meets that
function isTheirs({ id, name }: Performer, team: Scenario) {
  if (sample.performers.some((theirs) => id === theirs.id && name === theirs.name)) return true
  const results = sample.results.filter(
    ({ performerId, measureId }) =>
      performerId === id && team.measures.some((measure) => measure.id === measureId),
  )
  return (
    results.length > 0 &&
    results.every(({ measureId, value }) => resultOf(team, id, measureId) === value)
  )
}
