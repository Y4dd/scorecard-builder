import type { Problem } from '../logic/validate.ts'
import type { Unreadable } from '../store/saved.ts'
import { TEAM_KEY, UNREADABLE_KEY } from '../store/saved.ts'
import { day } from './compare.ts'
import { problemText } from './validate.ts'

/** "Make this mine", the line under the header, and what is said about saved data. */
export const teamCopy = {
  label: 'Your team',
  name: 'Team name',
  makeMine: 'Make this mine',
  /** What a copy of the sample is called. */
  newName: 'My team',
  lookAtSample: 'Look at the sample',
  back: 'Back to your team',

  saved: 'Saved in this browser.',
  /** While the sliders on Compare are moved and not applied. It comes with the first move, above the sliders,
   * so it takes one line beside the link even on the narrowest phone. */
  weightsMoved: 'Weights not saved yet.',
  notYet: 'Not saved yet.',
  notSaved: 'Not saved.',
  /** Only the first problem, because there can be one per person. With names hidden, it names nobody. */
  toFix: (problems: readonly Problem[], namesHidden: boolean) => {
    // By their full words, so that hiding the names doesn't change how many there are.
    const different = new Map(problems.map((problem) => [problemText(problem), problem]))
    const [first, ...more] = different.values()
    const { performer } = first
    const text = problemText(
      namesHidden && performer ? { ...first, performer: { ...performer, name: '' } } : first,
    )
    return more.length > 0 ? `${text} Then ${more.length} more.` : text
  },
  /** Where a result shows, on paper too, while the team has changes that can't be saved. */
  stale: 'These figures leave out the team’s latest changes.',
  /** The same beside another reason, so that both take two lines on a laptop and move nothing. */
  staleToo: 'These figures are older.',
  failed:
    'This browser didn’t keep it: its storage may be full or turned off. Your changes are on this page until you close it.',
  retry: 'Try again',
  conflict: 'Another tab changed this team. Which version do you want? The other is lost.',
  keepThis: 'This tab’s',
  takeOther: 'The other tab’s',

  unreadable: ({ key, newer }: Unreadable) => {
    if (key !== TEAM_KEY) {
      const when = day.format(new Date(key.slice(UNREADABLE_KEY.length)))
      return `A saved team that this page couldn’t read was set aside on ${when}. It is unchanged.`
    }
    return newer
      ? 'The team saved in this browser comes from a newer version of this page. Reload the page to get that version. The team is unchanged.'
      : 'The team saved in this browser can’t be read. It is unchanged, and stays in this browser if you start a new one.'
  },
  download: 'Download it',
  downloadName: 'scorecard-builder-unreadable-team.json',
  delete: 'Delete it',

  askReplace: (name: string) => ({
    title: `Replace ${name}?`,
    text: `A copy of the sample takes its place. ${name} can’t be brought back.`,
    yes: 'Replace it',
    no: 'Keep my team',
  }),
  askDelete: {
    title: 'Delete the team that was set aside?',
    text: 'It can’t be brought back, unless you downloaded it.',
    yes: 'Delete it',
    no: 'Keep it',
  },
}
