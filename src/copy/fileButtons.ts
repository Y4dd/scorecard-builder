import type { ReadResult } from '../store/read.ts'
import type { LastCopy, Saved } from '../store/saved.ts'
import type { Scenario } from '../types.ts'
import { day } from './compare.ts'
import { importCsvCopy } from './importCsv.ts'
import { problemText } from './validate.ts'

const moment = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeStyle: 'short' })

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** A file can say anything here, so a time that can't be read is left out. */
const lastChanged = (what: string, updatedAt: string) =>
  Number.isNaN(Date.parse(updatedAt))
    ? ''
    : ` ${what} was last changed on ${moment.format(new Date(updatedAt))}.`

/** Where a file is damaged, from a path such as "measures.0.goal". */
function part(at: string) {
  const [list, i] = at.split('.')
  const rows: Record<string, string> = {
    measures: 'measure',
    performers: 'person',
    results: 'result',
    plans: 'plan',
  }
  const others: Record<string, string> = {
    name: 'the team’s name',
    period: 'the period',
    measures: 'the measures',
    performers: 'the people',
    results: 'the results',
    plans: 'the plans',
    comparePlanIds: 'the two plans to compare',
    updatedAt: 'the time of the last change',
  }
  return i && rows[list] ? `${rows[list]} ${Number(i) + 1}` : (others[list] ?? '')
}

/** Why a file can't be used. `unread` is one the browser couldn't even read. */
export type Refusal = Exclude<ReadResult, { ok: true }> | { ok: false; why: 'unread' }

function reason(file: string, refusal: Refusal): string {
  switch (refusal.why) {
    case 'unread':
      return 'The browser couldn’t read it. It may have been moved, renamed or deleted.'
    case 'notJson':
      // Without a team there is no People screen yet, only "Make this mine".
      return /\.(csv|tsv|xlsx?)$/i.test(file)
        ? `It isn’t a copy of a team. To bring in people from a spreadsheet, use “${importCsvCopy.file}” on the People screen of your own team.`
        : 'It isn’t a copy of a team, or only a part of one.'
    case 'notAScenario':
      return 'It comes from another program. Only a file from “Download a copy” can be opened here.'
    case 'newer':
      return 'It comes from a newer version of this page. Reload the page to get that version, then open the file again.'
    case 'damaged': {
      const where = part(refusal.at)
      return `It is damaged. ${where ? 'This' : 'A'} part is missing or can’t be read${where && `: ${where}`}.`
    }
    case 'refused': {
      const [first, ...more] = new Set(refusal.problems.map(problemText))
      const rest =
        more.length > 0 ? ` It has ${count(more.length, 'more problem', 'more problems')}.` : ''
      return `The team in it can’t be compared. ${first}${rest}`
    }
  }
}

/** Every word about downloading a copy of the team and opening a file. */
export const fileButtonsCopy = {
  download: 'Download a copy',
  open: 'Open a file',

  /**
   * The team's name and the day and time here, without what a file name can't have. To the second, because
   * a second file with the same name didn't show up in Safari (docs/decisions/phase-0.md, P0-T3).
   */
  fileName: (team: string, now: Date, type = 'json') => {
    const allowed = team.replace(/[\\/:*?"<>|\p{Cc}\s]+/gu, ' ').replace(/^[ .]+/, '')
    // Counted in whole characters. Four bytes each at most, and a file name can have 255.
    const name = [...allowed].slice(0, 50).join('').trim() || 'Team'
    // Shifted, because this always writes the time in London, where it can be tomorrow already.
    const here = new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString()
    return `${name} ${here.slice(0, 10)} ${here.slice(11, 19).replaceAll(':', '.')}.${type}`
  },

  /** The reminder. `stored`: the browser has this version, and it isn't only on the page. `behind`: the team has
   * changes that can't be saved, so a copy lacks them. That comes first, right beside the button. */
  backup: (team: Scenario, copy: LastCopy | null, stored: boolean, behind: boolean) => {
    const out = 'A copy downloaded now leaves out your latest changes, which aren’t saved yet. '
    const where = stored ? 'This team is only in this browser' : 'This team is only on this page'
    const place = `${behind ? out : ''}${where}`
    const safari =
      stored && !behind
        ? ' Safari deletes it after seven days of browsing without a visit to this page.'
        : ''
    if (!copy) return `${place}, and you haven’t downloaded a copy.${safari}`
    const on = day.format(new Date(copy.at))
    if (copy.updatedAt === team.updatedAt) {
      const file = copy.how === 'opened' ? 'the file you opened' : 'the copy you downloaded'
      return `${place} and in ${file} on ${on}.${safari}`
    }
    const since = copy.how === 'opened' ? 'opened its file' : 'downloaded a copy'
    return `${place}. It has changed since you ${since} on ${on}.${safari}`
  },

  /** Before a file is opened: what is in it, and what goes when there is a team already. */
  ask: (file: Scenario, { team, valid, problems }: Pick<Saved, 'team' | 'valid' | 'problems'>) => {
    const people = count(file.performers.length, 'person', 'people')
    const measures = count(file.measures.length, 'measure', 'measures')
    const plans = count(file.plans.length, 'plan', 'plans')
    const holds = `The file holds ${file.name.trim()}, with ${people}, ${measures} and ${plans}.${lastChanged('It', file.updatedAt)}`
    if (!team || !valid) {
      return {
        title: `Open ${file.name.trim()}?`,
        text: holds,
        yes: 'Open it',
        no: 'Don’t open it',
      }
    }
    const name = valid.name.trim() // the one on the page can be empty just now
    const unsaved = problems.length > 0 ? ', and what isn’t saved yet is in no copy' : ''
    return {
      title: `Replace ${name}?`,
      text: `${holds}${lastChanged(name, team.updatedAt)} It can’t be brought back unless you have a copy${unsaved}.`,
      yes: 'Replace it',
      no: 'Keep my team',
    }
  },

  refuse: (file: string, refusal: Refusal) => ({
    title: 'This file can’t be used',
    text: `${file}: ${reason(file, refusal)} Nothing on this page has changed.`,
    yes: 'Choose another file',
    no: 'Close',
  }),
}
