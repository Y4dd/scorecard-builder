import type { Ref } from 'preact'
import type { Problem } from '../logic/validate.ts'
import type { Scenario } from '../types.ts'

/** The person's own team, and the one way to change it. */
export interface TeamProps {
  /** As the screens show it. It can have problems, and a figure that isn't a number yet is NaN. */
  scenario: Scenario
  /** Why it isn't saved. Each names the measure, person or plan and the field to show it at. */
  problems: Problem[]
  /** Takes the whole scenario with the change in it. It is saved if it has no problems, and what is typed only
   * once its field is left (src/store/saved.ts). */
  onChange: (next: Scenario) => void
}

export interface ScreenProps extends TeamProps {
  /** For the screen's own heading, which gets the focus when the screen opens. */
  heading: Ref<HTMLHeadingElement>
}
