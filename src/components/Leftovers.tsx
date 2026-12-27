import { list } from '../copy/compare.ts'
import { leftoversCopy } from '../copy/leftovers.ts'
import { leftovers } from '../logic/leftovers.ts'
import type { Scenario } from '../types.ts'

/** What in an own team is still the sample's, with links to where to replace it, in the order to do that. */
export function Leftovers({ team }: { team: Scenario }) {
  const parts = leftoversCopy.parts(leftovers(team))
  if (parts.length === 0) return null
  let place = 0
  return (
    <p class="leftovers">
      <strong>{leftoversCopy.still}</strong>{' '}
      {list.formatToParts(parts.map(({ text }) => text)).map(({ type, value }) => {
        if (type === 'literal') return value
        const { screen } = parts[place++]
        return (
          <a key={screen} href={`#${screen}`}>
            {value}
          </a>
        )
      })}
      . {leftoversCopy.replace(parts.length)}
    </p>
  )
}
