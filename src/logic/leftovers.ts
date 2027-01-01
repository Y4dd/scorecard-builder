import { sampleScenario as sample } from '../data/sampleScenario.ts'
import type { Performer, Scenario } from '../types.ts'
import { resultOf } from './people.ts'

/**
 * What an own team still has of the sample it started as. A result with any of it isn't the team's own yet.
 *
 * For the measures it takes all of them, because a team can keep one on purpose. Of the plans it is the one
 * with a bonus on one measure, which stands for how the team is paid now: a scorecard's cap is only a proposal,
 * which a team can keep as well, and the sample's minimum isn't copied (sampleScenario.ts).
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
    bonusCents: theirBonus(team),
    // On another measure too: the sample's threshold then stands for something else, and isn't the team's either.
    // shortcut: a team whose own plan really has the sample's threshold and payout is told so for good, unless it
    // makes a new plan for it, save that it was seen if anyone meets that
    plan: plans.find(
      (plan) =>
        plan.type === 'threshold' &&
        comparePlanIds.includes(plan.id) &&
        sample.plans.some(
          (theirs) =>
            theirs.type === 'threshold' &&
            plan.id === theirs.id &&
            plan.threshold === theirs.threshold &&
            plan.payoutCents === theirs.payoutCents,
        ),
    ),
  }
}

/**
 * The sample's bonus opportunity, while everybody who came with the sample still has it, a scorecard pays a
 * share of it, and no compared plan pays that amount too. The team pays another amount then, or the actual ones,
 * so this one was likely overlooked. It is in a column that a typed name and result don't touch.
 */
// shortcut: a team that really wants to offer this amount beside a plan that pays another is told so for good,
// on paper too, unless its people come from a file or are added new, save that it was seen if anyone meets that
function theirBonus({ performers, plans, comparePlanIds }: Scenario) {
  const [{ bonusOpportunityCents: cents }] = sample.performers
  const came = performers.filter(({ id }) => sample.performers.some((theirs) => theirs.id === id))
  const compared = plans.filter(({ id }) => comparePlanIds.includes(id))
  const overlooked =
    came.length > 0 &&
    came.every((one) => one.bonusOpportunityCents === cents) &&
    compared.some(({ type }) => type === 'scorecard') &&
    !compared.some((plan) => plan.type === 'threshold' && plan.payoutCents === cents)
  return overlooked ? cents : undefined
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
