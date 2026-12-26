import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sampleScenario } from '../data/sampleScenario.ts'
import type { Scenario } from '../types.ts'
import { isUnsaved, openStore, PREFIX, TEAM_KEY, UNREADABLE_KEY } from './saved.ts'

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
