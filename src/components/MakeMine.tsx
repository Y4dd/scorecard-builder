import { useState } from 'preact/hooks'
import { teamCopy } from '../copy/team.ts'
import { copyOfSample } from '../data/sampleScenario.ts'
import type { Scenario } from '../types.ts'
import { Question } from './Question.tsx'

/** Starts an own team with a copy of the sample. Asks first when there is a team already. */
export function MakeMine({
  team,
  onMake,
}: {
  team: Scenario | null
  onMake: (scenario: Scenario) => void
}) {
  const [asking, setAsking] = useState(false)
  const make = () => onMake(copyOfSample(teamCopy.newName))
  return (
    <>
      <button type="button" onClick={team ? () => setAsking(true) : make}>
        {teamCopy.makeMine}
      </button>
      {team && asking && (
        <Question
          words={teamCopy.askReplace(team.name.trim() || teamCopy.label)}
          onAnswer={(yes) => {
            setAsking(false)
            if (yes) make()
          }}
        />
      )}
    </>
  )
}
