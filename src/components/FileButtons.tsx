import type { Scenario } from '../types.ts'
import './fileButtons.css'

/**
 * Downloads a copy of the team and opens a file. Empty until P2-T2. It is in the line under the header,
 * and in the header while the sample shows.
 */
export function FileButtons(_props: {
  /** The team's last version without problems, or null when there is no team. */
  team: Scenario | null
  /** The sample shows, so there is nothing to download, only a file to open. */
  sample: boolean
  /** Puts a scenario from a file in place of the team and shows it. Ask first if there is a team. */
  onOpen: (scenario: Scenario) => void
}) {
  return null
}
