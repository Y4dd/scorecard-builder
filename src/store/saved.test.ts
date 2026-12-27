import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sampleScenario } from '../data/sampleScenario.ts'
import type { Scenario } from '../types.ts'
import {
  COPY_KEY,
  isPending,
  isUnsaved,
  openStore,
  PREFIX,
  TEAM_KEY,
  UNREADABLE_KEY,
} from './saved.ts'

/** A browser's storage: what is in it, and how many characters it takes. */
class FakeStorage implements Storage {
  items = new Map<string, string>()
  room = Number.POSITIVE_INFINITY
  get length() {
    return this.items.size
  }
  key = (i: number) => [...this.items.keys()][i] ?? null
  getItem = (key: string) => this.items.get(key) ?? null
  setItem(key: string, value: string) {
    const others = [...this.items].filter(([other]) => other !== key)
    const used = others.reduce((sum, [other, text]) => sum + other.length + text.length, 0)
    if (used + key.length + value.length > this.room) throw new Error('QuotaExceededError')
    this.items.set(key, value)
  }
  removeItem = (key: string) => void this.items.delete(key)
  clear = () => this.items.clear()
}

const team = (name: string): Scenario => ({ ...sampleScenario, name })
const invalid = (name: string): Scenario => ({
  ...team(name),
  comparePlanIds: ['plan-a', 'plan-a'],
})
const text = (name: string) => JSON.stringify(team(name))

/** A storage with this in it, and a way to open tabs on it that hear of each other's saves. */
function browser(stored?: string) {
  const storage = new FakeStorage()
  if (stored !== undefined) storage.items.set(TEAM_KEY, stored)
  const open = () =>
    openStore(
      () => storage,
      () => {},
    )
  const inStorage = () => JSON.parse(storage.getItem(TEAM_KEY) as string).name
  const aside = () => [...storage.items].filter(([key]) => key.startsWith(UNREADABLE_KEY))
  return { storage, open, inStorage, aside }
}

test('opening, whatever is stored, writes nothing', () => {
  for (const stored of [undefined, text('Mine'), 'garbage', '{"schemaVersion": 99}']) {
    const { storage, open } = browser(stored)
    const before = [...storage.items]
    open()
    assert.deepEqual([...storage.items], before)
  }
})

test('a valid change is saved at once, with its time, and is there on the next visit', () => {
  const { storage, open } = browser()
  const store = open()
  assert.equal(store.saved.team?.name, undefined)
  store.change(team('Mine'))
  assert.equal(isUnsaved(store.saved), false)
  assert.notEqual(store.saved.team?.updatedAt, sampleScenario.updatedAt)
  assert.deepEqual(open().saved, store.saved)
  assert.ok([...storage.items.keys()].every((key) => key.startsWith(PREFIX)))
})

test('a whole scenario put in place keeps its own time', () => {
  const { storage, open } = browser()
  open().replace(team('From a file'))
  assert.equal(storage.getItem(TEAM_KEY), text('From a file'))
})

test('a change with problems is kept on the page, and the last valid version stays saved', () => {
  const { storage, open } = browser(text('Mine'))
  const store = open()
  store.change(invalid('Mine, changed'))
  const { team: shown, valid, problems } = store.saved
  assert.deepEqual([shown?.name, valid?.name], ['Mine, changed', 'Mine'])
  assert.deepEqual(problems, [{ code: 'samePlan', field: 'comparedPlan', place: 1 }])
  assert.ok(isUnsaved(store.saved))
  assert.equal(storage.getItem(TEAM_KEY), text('Mine'))
  store.change(team('Mine, repaired'))
  assert.deepEqual([store.saved.problems, isUnsaved(store.saved)], [[], false])
  assert.equal(store.saved.valid?.name, 'Mine, repaired')
})

test('what is being typed waits, and only its last version can be saved', () => {
  const { storage, open, inStorage } = browser(text('Mine'))
  const store = open()
  store.typing()
  for (const name of ['Min', 'M', 'Mi']) store.change(team(name))
  assert.equal(store.saved.team?.name, 'Mi')
  assert.equal(store.saved.valid?.name, 'Mine')
  assert.equal(storage.getItem(TEAM_KEY), text('Mine'))
  assert.equal(isUnsaved(store.saved), false)
  assert.equal(isPending(store.saved), true)
  store.leave()
  assert.equal(store.saved.valid?.name, 'Mi')
  assert.equal(inStorage(), 'Mi')
  assert.equal(isPending(store.saved), false)
  // The field is left, so the next change is a button's.
  store.change(team('Yours'))
  assert.equal(inStorage(), 'Yours')
})

test('a value that ends with a problem leaves the version from before it was typed', () => {
  const { storage, open, inStorage } = browser(text('Mine'))
  const store = open()
  store.typing()
  store.change(team('M'))
  store.change(invalid('M'))
  store.leave()
  assert.equal(store.saved.valid?.name, 'Mine')
  assert.equal(store.saved.problems.length, 1)
  assert.equal(storage.getItem(TEAM_KEY), text('Mine'))
  // Put right, it counts from there.
  store.typing()
  store.change(team('Yours'))
  store.leave()
  assert.equal(inStorage(), 'Yours')
})

test('what is typed is kept while the page may go, and taken back if it ends with a problem', () => {
  const { open, inStorage } = browser(text('Mine'))
  const [store, other] = [open(), open()]
  store.typing()
  store.change(team('M'))
  store.keep()
  assert.equal(inStorage(), 'M')
  other.check()
  assert.equal(other.saved.team?.name, 'M')
  store.typing()
  store.change(invalid('M'))
  store.keep()
  assert.equal(store.saved.valid?.name, 'Mine')
  assert.equal(inStorage(), 'Mine')
  store.change(team('Yours'))
  store.leave()
  assert.equal(inStorage(), 'Yours')
  // What was finished isn't taken back.
  store.typing()
  store.change(invalid('Yours'))
  store.leave()
  assert.equal(inStorage(), 'Yours')
})

test('leaving a field in which nothing was typed writes nothing', () => {
  const { storage, open } = browser('garbage')
  const store = open()
  for (const act of [store.keep, store.leave, store.typing, store.keep, store.leave]) act()
  assert.deepEqual([...storage.items], [[TEAM_KEY, 'garbage']])
})

test('a full storage: the error stays until a save works, and nothing is lost', () => {
  const { storage, open, inStorage } = browser(text('Mine'))
  const store = open()
  storage.room = 10
  store.change(team('Mine, changed'))
  assert.ok(store.saved.failed && isUnsaved(store.saved))
  assert.equal(store.saved.valid?.name, 'Mine, changed') // Compare goes on with it
  assert.equal(inStorage(), 'Mine')
  store.change(invalid('Mine, changed again'))
  assert.ok(store.saved.failed)
  store.change(team('Mine, at last'))
  assert.ok(store.saved.failed)
  storage.room = Number.POSITIVE_INFINITY
  store.retry()
  assert.equal(isUnsaved(store.saved), false)
  assert.equal(inStorage(), 'Mine, at last')
})

test('trying again saves the last valid version, and keeps a problem typed since', () => {
  const { storage, open, inStorage } = browser(text('Mine'))
  const store = open()
  storage.room = 10
  store.change(team('Mine, changed'))
  store.change(invalid('Mine, half typed'))
  storage.room = Number.POSITIVE_INFINITY
  store.retry()
  assert.equal(inStorage(), 'Mine, changed')
  assert.deepEqual([store.saved.failed, store.saved.team?.name], [false, 'Mine, half typed'])
  assert.ok(isUnsaved(store.saved))
})

test('no storage at all: the app goes on in memory and says so at the first save', () => {
  const store = openStore(
    () => {
      throw new Error('SecurityError')
    },
    () => {},
  )
  assert.deepEqual([store.saved.team, store.saved.failed], [null, false])
  store.change(team('Mine'))
  assert.deepEqual([store.saved.valid?.name, store.saved.failed], ['Mine', true])
  store.check()
  store.keepThis()
  assert.deepEqual([store.saved.valid?.name, store.saved.failed], ['Mine', true])
})

test('data that can’t be read is set aside unchanged before the first save', () => {
  const broken = JSON.stringify(invalid('Mine'))
  for (const [stored, newer] of [
    ['{"name": "Half a te', false],
    [broken, false],
    [`${JSON.stringify({ ...team('Mine'), schemaVersion: 99, extra: 'é' })} `, true],
  ] as const) {
    const { open, inStorage, aside } = browser(stored)
    const store = open()
    assert.equal(store.saved.team, null)
    assert.deepEqual(store.saved.unreadable, [{ key: TEAM_KEY, text: stored, newer }])
    store.change(invalid('New'))
    assert.deepEqual(aside(), [])
    store.change(team('New'))
    store.change(team('Newer'))
    assert.equal(inStorage(), 'Newer')
    const [[key, kept], ...more] = aside()
    assert.deepEqual([kept, more], [stored, []])
    assert.ok(!Number.isNaN(Date.parse(key.slice(UNREADABLE_KEY.length))), key)
    // The next visit still offers it, until it is deleted.
    const next = open()
    assert.deepEqual(next.saved.unreadable, [{ key, text: stored, newer }])
    next.forget(next.saved.unreadable[0])
    assert.deepEqual([aside(), next.saved.unreadable], [[], []])
    assert.equal(inStorage(), 'Newer')
  }
})

test('without room to set it aside, unreadable data is never replaced', () => {
  const { storage, open, aside } = browser('garbage')
  const store = open()
  storage.room = 20
  store.change(team('New'))
  assert.ok(store.saved.failed)
  assert.deepEqual([...storage.items], [[TEAM_KEY, 'garbage']])
  // Room for the copy only: one copy, however often it is tried.
  storage.room = 200
  for (const name of ['New', 'New 2', 'New 3']) store.change(team(name))
  assert.equal(storage.getItem(TEAM_KEY), 'garbage')
  assert.deepEqual(
    aside().map(([, kept]) => kept),
    ['garbage'],
  )
  assert.deepEqual(
    store.saved.unreadable.map(({ key }) => key),
    [TEAM_KEY],
  )
  storage.room = Number.POSITIVE_INFINITY
  store.retry()
  assert.equal(store.saved.failed, false)
  assert.deepEqual(
    aside().map(([, kept]) => kept),
    ['garbage'],
  )
})

test('only what was set aside can be deleted', () => {
  const { storage, open } = browser('garbage')
  const store = open()
  store.forget(store.saved.unreadable[0])
  assert.equal(storage.getItem(TEAM_KEY), 'garbage')
})

test('a tab with nothing unsaved shows what another tab saved', () => {
  const { open } = browser()
  const [a, b] = [open(), open()]
  a.change(team('From A'))
  b.check()
  assert.equal(b.saved.team?.name, 'From A')
  b.change(team('From B'))
  a.check()
  assert.deepEqual([a.saved.team?.name, a.saved.conflict], ['From B', false])
})

test('a tab never overwrites a version it hasn’t seen, even before it hears of it', () => {
  const { open, inStorage } = browser(text('Mine'))
  const [a, b] = [open(), open()]
  a.change(team('From A'))
  b.change(team('From B'))
  assert.ok(b.saved.conflict && isUnsaved(b.saved))
  assert.equal(inStorage(), 'From A')
  b.change(team('From B again'))
  assert.equal(inStorage(), 'From A')
  assert.equal(b.saved.valid?.name, 'From B again')

  b.keepThis()
  assert.deepEqual([b.saved.conflict, inStorage()], [false, 'From B again'])
  a.check()
  assert.equal(a.saved.team?.name, 'From B again')
})

test('a tab with unsaved changes asks, and can take the other tab’s version', () => {
  const { open, inStorage } = browser(text('Mine'))
  const [a, b] = [open(), open()]
  b.change(invalid('From B'))
  a.change(team('From A'))
  b.check()
  assert.deepEqual([b.saved.conflict, b.saved.team?.name], [true, 'From B'])
  b.takeOther()
  assert.deepEqual([b.saved.team?.name, isUnsaved(b.saved)], ['From A', false])
  assert.equal(inStorage(), 'From A')
})

test('a tab in which somebody is typing asks too, and never undoes another tab’s version', () => {
  const { open, inStorage } = browser(text('Mine'))
  const [store, other] = [open(), open()]
  store.typing()
  store.change(team('Typed here'))
  other.change(team('Typed there'))
  store.check()
  assert.equal(store.saved.conflict, true)
  assert.equal(store.saved.team?.name, 'Typed here')
  store.leave()
  assert.equal(inStorage(), 'Typed there')
  store.keepThis()
  assert.equal(inStorage(), 'Typed here')

  // Nothing waits after `keep`, so the other version comes in. It isn't what is taken back then.
  store.typing()
  store.change(team('Kept'))
  store.keep()
  other.check()
  other.change(team('Newer'))
  store.check()
  assert.equal(store.saved.team?.name, 'Newer')
  store.typing()
  store.change(invalid('Newer'))
  store.leave()
  assert.equal(inStorage(), 'Newer')
})

test('typing can be taken back as if it had never been', () => {
  const { storage, open, inStorage } = browser(text('Mine'))
  const store = open()
  const [was, before] = [store.saved, storage.getItem(TEAM_KEY)]
  store.undo() // nothing was typed
  assert.equal(store.saved, was)

  for (const typed of [team('Min'), invalid('Mine')]) {
    store.typing()
    store.change(typed)
    store.undo()
    // The same version, with its time, so no copy looks older than it is.
    assert.equal(store.saved.team, was.team)
    assert.equal(store.saved.valid, was.valid)
    assert.deepEqual(store.saved.problems, [])
    store.leave()
    assert.equal(storage.getItem(TEAM_KEY), before)
  }

  // Also when the page was hidden on the way.
  store.typing()
  store.change(team('Min'))
  store.keep()
  assert.equal(inStorage(), 'Min')
  store.undo()
  assert.deepEqual(JSON.parse(storage.getItem(TEAM_KEY) ?? ''), team('Mine'))
  assert.equal(store.saved.valid, was.valid)
})

test('taking typing back leaves earlier changes and problems as they were', () => {
  const { open, inStorage } = browser(text('Mine'))
  const store = open()
  store.change(invalid('Next'))
  const { team: draft, problems } = store.saved
  store.typing()
  store.change(team('Nex')) // which happens to put the problem right
  store.undo()
  assert.deepEqual([store.saved.team, store.saved.problems], [draft, problems])
  assert.deepEqual([store.saved.valid?.name, inStorage()], ['Mine', 'Mine'])

  // What was finished stays.
  store.typing()
  store.change(team('Finished'))
  store.leave()
  store.undo()
  assert.deepEqual([store.saved.team?.name, inStorage()], ['Finished', 'Finished'])
})

test('taking typing back never replaces another tab’s version', () => {
  const { open, inStorage } = browser(text('Mine'))
  const [a, b] = [open(), open()]
  a.typing()
  a.change(team('Min'))
  b.change(team('From B'))
  a.check()
  a.undo()
  a.leave()
  assert.ok(a.saved.conflict)
  assert.equal(inStorage(), 'From B')
  a.takeOther()
  assert.equal(a.saved.team?.name, 'From B')
})

test('the other tab’s version can be gone by the time it is chosen', () => {
  const { storage, open } = browser(text('Mine'))
  const [a, b] = [open(), open()]
  b.change(invalid('From B'))
  a.change(team('From A'))
  b.check()
  storage.clear()
  b.takeOther()
  assert.deepEqual([b.saved.team?.name, b.saved.failed, b.saved.conflict], ['From B', true, false])
})

test('keeping a version with problems replaces the other one only once it is valid', () => {
  const { open, inStorage } = browser(text('Mine'))
  const [a, b] = [open(), open()]
  b.change(invalid('From B'))
  a.change(team('From A'))
  b.check()
  b.keepThis()
  assert.deepEqual([b.saved.conflict, inStorage()], [false, 'From A'])
  b.change(team('From B'))
  assert.equal(inStorage(), 'From B')
})

test('a tab of an older app sets a newer version aside before it replaces it', () => {
  const { storage, open, aside } = browser(text('Mine'))
  const store = open()
  store.change(invalid('Changed'))
  const newer = JSON.stringify({ schemaVersion: 99 })
  storage.items.set(TEAM_KEY, newer)
  store.check()
  assert.ok(store.saved.conflict)
  store.keepThis()
  store.change(team('Changed'))
  assert.deepEqual(
    aside().map(([, kept]) => kept),
    [newer],
  )
})

test('a storage emptied by something else leaves the team on the page, to be saved again', () => {
  const { storage, open, inStorage } = browser(text('Mine'))
  const store = open()
  storage.clear()
  store.check()
  assert.deepEqual([store.saved.team?.name, store.saved.failed], ['Mine', true])
  store.retry()
  assert.deepEqual([inStorage(), store.saved.failed], ['Mine', false])
})

test('another key changing is no news', () => {
  const { storage, open } = browser(text('Mine'))
  const store = open()
  store.change(invalid('Changed'))
  storage.setItem('another-site', 'x')
  store.check()
  assert.equal(store.saved.conflict, false)
})

test('the last copy is remembered with its version, until another team takes the place', () => {
  const { storage, open } = browser(text('Mine'))
  const store = open()
  assert.equal(store.saved.copy?.how, undefined)
  store.noteCopy('downloaded')
  const { copy } = store.saved
  assert.deepEqual([copy?.how, copy?.updatedAt], ['downloaded', sampleScenario.updatedAt])
  store.change(team('Mine, changed'))
  store.noteCopy('downloaded')
  store.change(invalid('Mine, half typed'))
  // A copy holds the last version without problems, so what was typed since isn't in it.
  store.noteCopy('downloaded')
  const version = store.saved.valid?.updatedAt
  assert.equal(store.saved.copy?.updatedAt, version)
  assert.deepEqual(open().saved.copy, store.saved.copy)
  store.replace(team('From a file'))
  assert.deepEqual([store.saved.copy, storage.getItem(COPY_KEY)], [null, null])
})

test('a copy downloaded in another tab counts here too', () => {
  const { open } = browser(text('Mine'))
  const [a, b] = [open(), open()]
  a.noteCopy('downloaded')
  b.check()
  assert.deepEqual(b.saved.copy, a.saved.copy)
})

test('the record of the last copy never ends up beside another team', () => {
  const { storage, open, inStorage } = browser(text('Mine'))
  const store = open()
  store.noteCopy('downloaded')
  const mine = storage.getItem(COPY_KEY)
  const room = [...storage.items].reduce((sum, [key, kept]) => sum + key.length + kept.length, 0)
  storage.room = room
  store.replace(team('From a file, with a longer name'))
  store.noteCopy('opened')
  assert.deepEqual([store.saved.failed, store.saved.copy?.how], [true, 'opened'])
  // Another key changing doesn't bring the old team's record here.
  store.check()
  assert.equal(store.saved.copy?.how, 'opened')
  assert.deepEqual([inStorage(), storage.getItem(COPY_KEY)], ['Mine', mine])
  storage.room = Number.POSITIVE_INFINITY
  store.retry()
  assert.deepEqual(open().saved.copy, store.saved.copy)

  // Nor beside the version that another tab saved.
  const [a, b] = [open(), open()]
  a.change(team('From A'))
  a.noteCopy('downloaded')
  b.replace(team('From a file'))
  b.noteCopy('opened')
  assert.ok(b.saved.conflict)
  assert.deepEqual(open().saved.copy, a.saved.copy)
  b.takeOther()
  assert.deepEqual(b.saved.copy, a.saved.copy)
})

test('without storage, the last copy is remembered on the page', () => {
  const { storage, open } = browser(text('Mine'))
  const store = open()
  storage.room = 0
  store.noteCopy('downloaded')
  assert.equal(store.saved.copy?.how, 'downloaded')
  assert.equal(storage.getItem(COPY_KEY), null)
})

test('a record of the last copy that can’t be read counts as none', () => {
  const at = '2026-12-26T12:00:00.000Z'
  for (const [record, isRead] of [
    [JSON.stringify({ how: 'downloaded', at, updatedAt: at }), true],
    ['garbage', false],
    ['{}', false],
    [JSON.stringify({ how: 'downloaded', at: 'yesterday', updatedAt: at }), false],
  ] as const) {
    const { storage, open } = browser(text('Mine'))
    storage.items.set(COPY_KEY, record)
    const { copy, team } = open().saved
    assert.deepEqual([copy !== null, team?.name], [isRead, 'Mine'], record)
  }
})
