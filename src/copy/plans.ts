import type { QuestionWords } from '../components/Question.tsx'
import { nameKey } from '../logic/validate.ts'
import type { Plan } from '../types.ts'

const named = ({ name }: Plan) => name.trim() || 'this plan'

/** Every word on the Plans screen, apart from what is wrong with a field (src/copy/fields.ts). */
export const plansCopy = {
  title: 'Plans',
  intro:
    'Describe how your team is paid now, and the plan you have in mind. Under each plan is the sentence Compare shows for it.',
  /** The two menus, read as one sentence: the first plan of the pair, then the second. */
  compared: ['Compare this plan', 'with this one in its place'],
  /** Under a plan that is in neither menu. */
  notCompared: () => {
    const [first, second] = plansCopy.compared
    return `This plan isn’t compared. To compare it, choose it at the top, in “${first}” or “${second}”.`
  },
  kinds: {
    threshold: 'A bonus on one measure',
    scorecard: 'A scorecard',
    actual: 'What was actually paid',
  } satisfies Record<Plan['type'], string>,
  name: 'Name',
  measure: 'Measure',
  /** With the unit of the measure it is for. */
  threshold: (unit = '') => (unit.trim() ? `Threshold (${unit.trim()})` : 'Threshold'),
  payout: 'Payout',
  cap: 'Cap (% of bonus)',
  /** Blank means none. */
  minimum: 'Minimum score, if any',
  /** Until it has a name. */
  unnamed: 'New plan',
  /**
   * What each plan is called in the menus and by a screen reader. As long as some have the same name,
   * each of those has its place in the list with it.
   */
  names: (plans: readonly Plan[]) => {
    const names = plans.map(({ name }) => name.trim() || plansCopy.unnamed)
    const keys = names.map(nameKey)
    return names.map((name, i) =>
      keys.indexOf(keys[i]) === keys.lastIndexOf(keys[i]) ? name : `${name} (${i + 1})`,
    )
  },
  amounts: (count: number, people: number) =>
    count === 0
      ? 'Nobody has an amount yet.'
      : `${count} of ${people} people ${count === 1 ? 'has' : 'have'} an amount.`,
  leftOut: 'Whoever has none is left out when this plan is compared.',
  toPeople: 'Type the amounts on the People screen',
  add: {
    threshold: 'Add a bonus on one measure',
    scorecard: 'Add a scorecard',
    actual: 'Add what was actually paid',
  } satisfies Record<Plan['type'], string>,
  remove: 'Remove',

  /** `amounts` is how many people have one in a plan of actual payouts. */
  askRemove: (plan: Plan, amounts: number): QuestionWords => ({
    title: `Remove ${named(plan)}?`,
    text:
      plan.type !== 'actual'
        ? 'Its rule goes with it and can’t be brought back.'
        : amounts === 0
          ? 'It has no amounts yet.'
          : `${amounts === 1 ? '1 amount goes' : `${amounts} amounts go`} with it and can’t be brought back.`,
    yes: 'Remove it',
    no: 'Keep it',
  }),
  /** When it is one of the two compared. The answer "yes" leads to its menu, or to the Add buttons. */
  inUse: (plan: Plan, hasAnother: boolean): QuestionWords => ({
    title: `${plan.name.trim() || 'This plan'} is being compared`,
    text: `It can’t be removed until another plan is compared in its place. ${hasAnother ? 'Choose one first.' : 'Add one first, then choose it.'}`,
    yes: hasAnother ? 'Choose another' : 'Go to the Add buttons',
    no: 'Keep it',
  }),
}
