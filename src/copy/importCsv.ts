import type { QuestionWords } from '../components/Question.tsx'
import type { countOf } from '../logic/people.ts'
import { required } from '../store/csv.ts'
import type { Measure, Plan } from '../types.ts'
import { list, sentence } from './compare.ts'
import { peopleCopy, resultsAndPayouts, ungrouped } from './people.ts'

const people = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`

/** For a team that compares a plan of actual payouts. A column with nothing in it counts as none. */
const withoutPayouts =
  'Without amounts in an “actual_payout” column, everyone is left out of both plans until you type them.'

/** Every word about importing people from a spreadsheet, apart from what is wrong with a cell (csv.ts). */
export const importCsvCopy = {
  label: 'Import from a spreadsheet',
  file: 'Import a CSV file',
  paste: 'Paste cells',
  template: 'Download a template',
  /** What the template's file is called, after the team's name. */
  templateName: (team: string) => `${team} people`,
  hint: 'Or bring in everyone from a spreadsheet. The template has the columns this team needs. You see what was read before anything is replaced.',
  excel:
    'In Excel, save as “CSV UTF-8”, because the plain CSV loses some letters. Let every decimal show first: the file holds each number as its cell shows it.',

  pasteTitle: 'Paste cells from a spreadsheet',
  /** With the names of this team's columns. A measure without a name has a message of its own. */
  pasteText: (measures: readonly Measure[], needsPayouts: boolean) => {
    const names = [...required, ...measures.map(({ name }) => name.trim())].filter(Boolean)
    return `Copy everyone’s rows together with the row of column names above them. The names have to be ${list.format(names.map((name) => `“${name}”`))}.${needsPayouts ? ` ${withoutPayouts}` : ''}`
  },
  cells: 'The copied cells',
  close: 'Close',

  /** Of the preview. A screen reader reads it too. */
  preview: 'The people as they were read',
  problems: 'What has to be put right',
  name: 'Name',
  role: 'Role',
  bonus: 'Bonus opportunity',
  paid: 'Actual payout',
  result: (value: number | null) => (value === null ? '' : ungrouped(value)),

  /** What a new plan with the file's actual payouts is called. `n` counts up from 1 while that is taken. */
  newPlan: (n: number) => (n === 1 ? 'Current bonus' : `Current bonus (${n})`),

  ask: ({
    file,
    read,
    incomplete,
    leaving,
    goes,
    paidTo,
    isNew,
    emptied,
    unpaid,
  }: {
    /** Its name, or null for pasted cells. */
    file: string | null
    /** How many people are in it. */
    read: number
    incomplete: number
    /** How many people the team has now, and what goes with them. */
    leaving: number
    goes: ReturnType<typeof countOf>
    /** The plan that gets the amounts, if there are any. */
    paidTo?: Plan
    /** That plan comes with the import. */
    isNew: boolean
    /** Plans that have amounts now and none afterwards. */
    emptied: readonly Plan[]
    /** There are no amounts, and a compared plan pays them. */
    unpaid: boolean
  }): QuestionWords => {
    const figures = resultsAndPayouts(goes)
    const sentences = [
      leaving > 0 &&
        `${leaving === 1 ? 'The person' : 'Everyone'} in this team goes${figures && `, with ${figures},`} and can’t be brought back unless you have a copy.`,
      incomplete > 0 &&
        (read === 1
          ? 'The new person is Incomplete.'
          : `Of the new ${read}, ${incomplete} ${incomplete === 1 ? 'is' : 'are'} Incomplete.`),
      paidTo &&
        sentence(
          `The actual payouts go into ${isNew ? 'a new plan,' : 'the plan'} ${peopleCopy.plan(paidTo)}`,
        ),
      emptied.length > 0 &&
        `${list.format(emptied.map(peopleCopy.plan))} ${emptied.length === 1 ? 'has' : 'have'} no actual payouts after that.`,
      unpaid && withoutPayouts,
    ]
    const added =
      file !== null
        ? `${people(read)} from ${file}`
        : read === 1
          ? 'this person'
          : `these ${read} people`
    const instead =
      file !== null ? `the ${read} from ${file}` : read === 1 ? 'this one' : `these ${read}`
    return {
      title: leaving > 0 ? `Replace ${people(leaving)} with ${instead}?` : `Add ${added}?`,
      text: sentences.filter(Boolean).join(' '),
      yes: leaving > 1 ? 'Replace everyone' : leaving === 1 ? 'Replace this person' : 'Add them',
      no: leaving > 0 ? 'Keep my people' : 'Don’t add them',
    }
  },

  /** `file` is its name, or null for pasted cells. */
  refuse: (file: string | null, count: number) => ({
    title: file === null ? 'These cells can’t be used yet' : `${file} can’t be used yet`,
    text: `${count === 1 ? 'One thing has' : `${count} things have`} to be put right first. Nothing in your team has changed.`,
    yes: file === null ? undefined : 'Choose a file',
    no: importCsvCopy.close,
  }),
  unread:
    'The browser couldn’t read the file. It may have been moved, renamed or deleted, or be open in another program.',
  tooLarge:
    'This is far more than the people of one team. If it is an Excel workbook, save it as “CSV UTF-8” first. Blank rows count too, so if there are many below the last person, copy only the filled rows and paste those.',
  /** Before the reason that a measure's name can't be used. */
  measureFirst: (reason: string) =>
    `Each measure is a column, so its name comes first. ${reason} You can change it on the Measures screen.`,

  /** The period stays as it was, and Compare names it. */
  done: (read: number) =>
    `${people(read)} ${read === 1 ? 'was' : 'were'} imported. Check that the period is still right.`,
  /** When what was paid isn't in the comparison. Then a link follows. */
  notCompared: (plan: Plan) => `${peopleCopy.plan(plan)} isn’t compared yet.`,
  toPlans: 'Choose it on the Plans screen',
}
