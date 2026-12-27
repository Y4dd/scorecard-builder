import type { leftovers } from '../logic/leftovers.ts'
import type { navCopy } from './app.ts'

export interface Part {
  screen: keyof typeof navCopy.screens
  text: string
}

/** The line above a result that isn't the team's own yet, because part of it is still the sample's. */
export const leftoversCopy = {
  still: 'Still the sample’s:',
  list: new Intl.ListFormat('en-US'),
  /** Each part with the screen to replace it on. In this order: the people's columns are the measures. */
  parts: ({ measures, people, plan }: ReturnType<typeof leftovers>): Part[] => [
    ...(measures ? [{ screen: 'measures', text: 'the measures' } as const] : []),
    ...(people > 0
      ? [{ screen: 'people', text: people === 1 ? '1 person' : `${people} people` } as const]
      : []),
    ...(plan ? [{ screen: 'plans', text: plan.name } as const] : []),
  ],
  replace: (parts: number) =>
    parts === 1
      ? 'Replace this to see your own team’s result.'
      : 'Replace them in that order to see your own team’s result.',
}
