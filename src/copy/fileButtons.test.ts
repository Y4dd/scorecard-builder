import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sampleScenario } from '../data/sampleScenario.ts'
import { readScenario } from '../store/read.ts'
import type { LastCopy } from '../store/saved.ts'
import type { Refusal } from './fileButtons.ts'

// Behind London, so a date taken from there would be wrong in the evening. Loaded after that, because the
// words keep the time zone they start with.
process.env.TZ = 'America/New_York'
const { fileButtonsCopy } = await import('./fileButtons.ts')

test('a file is named after the team and the day and time here', () => {
  const evening = new Date(2026, 11, 26, 21, 5, 9)
  const name = (team: string) => fileButtonsCopy.fileName(team, evening)
  const when = ' 2026-12-26 21.05.09.json'
  assert.equal(name('North desk'), `North desk${when}`)
  assert.equal(name(' Équipe 北 '), `Équipe 北${when}`)
  // What Windows refuses in a file name, and a dot that would hide the file on a Mac.
  assert.equal(name('..Sales/Support: "A*?" <1>|2\\3\n4'), `Sales Support A 1 2 3 4${when}`)
  assert.equal(name('???'), `Team${when}`)
  const long = name('😀'.repeat(200))
  assert.equal(long, `${'😀'.repeat(50)}${when}`)
  assert.ok(Buffer.byteLength(long) <= 255)
})

test('the reminder says where the team is, and whether the last file has this version', () => {
  const [on, now] = ['2026-12-20T17:00:00.000Z', sampleScenario.updatedAt]
  const safari = ' Safari deletes it after seven days of browsing without a visit to this page.'
  const cases: [copy: LastCopy | null, words: string][] = [
    [null, ', and you haven’t downloaded a copy.'],
    [
      { how: 'downloaded', at: on, updatedAt: now },
      ' and in the copy you downloaded on December 20, 2026.',
    ],
    [
      { how: 'opened', at: on, updatedAt: now },
      ' and in the file you opened on December 20, 2026.',
    ],
    [
      { how: 'downloaded', at: on, updatedAt: on },
      '. It has changed since you downloaded a copy on December 20, 2026.',
    ],
    [
      { how: 'opened', at: on, updatedAt: on },
      '. It has changed since you opened its file on December 20, 2026.',
    ],
  ]
  for (const [copy, words] of cases) {
    const backup = (stored: boolean, behind = false) =>
      fileButtonsCopy.backup(sampleScenario, copy, stored, behind)
    assert.equal(backup(true), `This team is only in this browser${words}${safari}`)
    // Not kept by the browser, so there is nothing for Safari to delete.
    assert.equal(backup(false), `This team is only on this page${words}`)
    // While something can't be saved, that comes first.
    const out = 'A copy downloaded now leaves out your latest changes, which aren’t saved yet. '
    assert.equal(backup(true, true), `${out}This team is only in this browser${words}`)
    assert.equal(backup(false, true), `${out}This team is only on this page${words}`)
  }
})

test('a question says what is in the file, and what goes', () => {
  const [first] = sampleScenario.performers
  const file = { ...sampleScenario, name: 'South desk', performers: [first], updatedAt: 'long ago' }
  const none = { team: null, valid: null, problems: [] }
  assert.equal(
    fileButtonsCopy.ask(file, none).text,
    'The file holds South desk, with 1 person, 3 measures and 2 plans.',
  )
  const valid = { ...sampleScenario, name: 'North desk', updatedAt: '2026-12-26T17:00:00.000Z' }
  const { title, text } = fileButtonsCopy.ask(file, { team: valid, valid, problems: [] })
  assert.equal(title, 'Replace North desk?')
  // The space before PM is a narrow one in some versions of Node.
  assert.match(text, /North desk was last changed on December 26, 2026 at 12:00\sPM\. It can’t be/)
  assert.match(text, /unless you have a copy\.$/)

  // The team on the page is newer than the version that could be saved, and a copy wouldn't have that.
  const typed = { ...valid, name: '', updatedAt: '2026-12-26T18:30:00.000Z' }
  const problems = [{ code: 'noName', field: 'name' }] as const
  const asked = fileButtonsCopy.ask(file, { team: typed, valid, problems: [...problems] })
  assert.equal(asked.title, 'Replace North desk?')
  assert.match(asked.text, /North desk was last changed on December 26, 2026 at 1:30\sPM\./)
  assert.match(asked.text, /unless you have a copy, and what isn’t saved yet is in no copy\.$/)
})

test('a file that can’t be used says why in plain words', () => {
  const why = (refusal: Refusal) => fileButtonsCopy.refuse('team.json', refusal).text
  const read = (change: object) => {
    const result = readScenario(JSON.stringify({ ...sampleScenario, ...change }))
    assert.ok(!result.ok)
    return why(result)
  }
  // The way in for a spreadsheet is somewhere else.
  const notJson: Refusal = { ok: false, why: 'notJson' }
  assert.equal(
    fileButtonsCopy.refuse('Team.CSV', notJson).text,
    'Team.CSV: It isn’t a copy of a team. To bring in people from a spreadsheet, use “Import a CSV file” on the People screen of your own team. Nothing on this page has changed.',
  )
  assert.match(why(notJson), /^team\.json: It isn’t a copy of a team, or only a part of one\. /)

  const [first, ...rest] = sampleScenario.measures
  const damaged = (part: string) =>
    `team.json: It is damaged. ${part}. Nothing on this page has changed.`
  const cases: [change: object, part: string][] = [
    [{ measures: [first, { ...first, goal: null }] }, ': measure 2'],
    [{ performers: undefined }, ': the people'],
    [{ results: [{}] }, ': result 1'],
    [{ plans: [{ type: 'lottery' }] }, ': plan 1'],
    [{ comparePlanIds: ['plan-a'] }, ': the two plans to compare'],
    [{ updatedAt: 5 }, ': the time of the last change'],
  ]
  for (const [change, part] of cases) {
    assert.equal(read(change), damaged(`This part is missing or can’t be read${part}`))
  }
  // An older version that is damaged can trip the step to this one.
  assert.equal(
    why({ ok: false, why: 'damaged', at: 'schemaVersion' }),
    damaged('A part is missing or can’t be read'),
  )

  const light = { ...first, weightTenths: first.weightTenths - 100 }
  assert.match(
    read({ measures: [light, ...rest] }),
    /can’t be compared\. The weights total 90%\. They must total 100%\. Nothing/,
  )
  assert.match(read({ measures: [light, ...rest], name: '' }), /It has 1 more problem\./)
})
