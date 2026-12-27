import type { leftovers } from '../logic/leftovers.ts'
import type { navCopy } from './app.ts'
import { shortMoney } from './compare.ts'

export interface Part {
  screen: keyof typeof navCopy.screens
  text: string
  /** On paper, if it takes more words there. */
  paper?: string
}

function peoplePart(count: number): Part {
  const text = count === 1 ? '1 person' : `${count} people`
  // The people can be real by now, with results that aren't.
  return {
    screen: 'people',
    text,
    paper: `the ${count === 1 ? 'name' : 'names'} or results of ${text}`,
  }
}

/** The line above a result that isn't the team's own yet, because part of it is still the sample's. */
export const leftoversCopy = {
  still: 'Still the sample’s:',
  /** Each part with the screen to replace it on. In this order: the people's columns are the measures. */
  parts: ({ measures, people, bonusCents, plan }: ReturnType<typeof leftovers>): Part[] => [
    ...(measures ? [{ screen: 'measures', text: 'the measures' } as const] : []),
    ...(people > 0 ? [peoplePart(people)] : []),
    ...(bonusCents !== undefined
      ? [
          {
            screen: 'people',
            text: `the bonus opportunity of ${shortMoney(bonusCents)}`,
          } as const,
        ]
      : []),
    // Its name can be blank while that isn't saved.
    ...(plan
      ? [{ screen: 'plans', text: plan.name.trim() || 'a plan without a name' } as const]
      : []),
  ],
  replace: (parts: number) =>
    parts === 1
      ? 'Replace this to see your own team’s result.'
      : 'Replace them in that order to see your own team’s result.',
}
