import { type Problem, validate } from '../logic/validate.ts'
import type { Scenario } from '../types.ts'
import { readScenario } from './read.ts'

/** Starts every key this app stores, because all of the account's Pages sites share one storage. */
export const PREFIX = 'scorecard-builder:'
export const TEAM_KEY = `${PREFIX}team`
/** Followed by the time at which data that couldn't be read was set aside. */
export const UNREADABLE_KEY = `${PREFIX}unreadable:`

export interface Unreadable {
  /** TEAM_KEY while nothing has replaced it, or the key it was set aside under. */
  key: string
  text: string
  /** Saved by a later version of this app. */
  newer: boolean
}

export interface Saved {
  /** The person's own team as the screens show and change it, or null while there is none. */
  team: Scenario | null
  /** Its last version without problems: what Compare shows. */
  valid: Scenario | null
  /** What has to change before `team` can be saved. */
  problems: Problem[]
  /** The browser didn't keep the last valid version. True until a save works. */
  failed: boolean
  /** Another tab has saved a version too, and this one waits for `keepThis` or `takeOther`. */
  conflict: boolean
  unreadable: Unreadable[]
}

/** Whether closing the page would lose something. */
export const isUnsaved = ({ team, problems, failed, conflict }: Saved) =>
  team !== null && (problems.length > 0 || failed || conflict)

export type Store = ReturnType<typeof openStore>

/**
 * The person's own team in the browser's storage. `storage` is asked for each time, because a browser
 * can refuse even that. Without it, the team lives in memory. Opening writes nothing.
 */
export function openStore(storage: () => Storage, onChange: (saved: Saved) => void) {
  /** The stored text this tab last read or wrote. It never overwrites any other. */
  let seen: string | null = null
  let saved = load()

  function load(): Saved {
    const nothing = { problems: [], failed: false, conflict: false }
    try {
      seen = storage().getItem(TEAM_KEY)
      const read = seen === null ? null : readScenario(seen)
      const team = read?.ok ? read.scenario : null
      return { ...nothing, team, valid: team, unreadable: findUnreadable() }
    } catch {
      return { ...nothing, team: null, valid: null, unreadable: [] } // the first save will say so
    }
  }

  /** What was set aside, oldest first. */
  function setAside(): Pick<Unreadable, 'key' | 'text'>[] {
    const store = storage()
    return Array.from({ length: store.length }, (_, i) => store.key(i) ?? '')
      .filter((key) => key.startsWith(UNREADABLE_KEY))
      .sort()
      .map((key) => ({ key, text: store.getItem(key) ?? '' }))
  }

  function findUnreadable(): Unreadable[] {
    const current = storage().getItem(TEAM_KEY)
    const unread = current !== null && !readScenario(current).ok
    // The same text can be under both keys, when it was set aside but the browser then refused the team.
    const aside = setAside().filter(({ text }) => !unread || text !== current)
    return [...(unread ? [{ key: TEAM_KEY, text: current }] : []), ...aside].map((item) => {
      const read = readScenario(item.text)
      return { ...item, newer: !read.ok && read.why === 'newer' }
    })
  }

  /** False when another tab's version is there. Throws when the browser refuses. */
  // shortcut: two tabs saving at the same instant could both pass this check, because the standard promises no
  // lock between reading and writing (https://html.spec.whatwg.org/multipage/webstorage.html), use Web
  // Locks if anyone meets that
  function write(team: Scenario): boolean {
    const store = storage()
    const current = store.getItem(TEAM_KEY)
    if (current !== null) {
      if (current !== seen) return false
      if (!readScenario(current).ok && !setAside().some(({ text }) => text === current)) {
        store.setItem(`${UNREADABLE_KEY}${new Date().toISOString()}`, current)
      }
    }
    const text = JSON.stringify(team)
    store.setItem(TEAM_KEY, text)
    seen = text
    return true
  }

  function set(changes: Partial<Saved>) {
    saved = { ...saved, ...changes }
    onChange(saved)
  }

  /** Saves a version without problems, and says how that went. */
  function save(team: Scenario): Partial<Saved> {
    try {
      return { conflict: !write(team), failed: false, unreadable: findUnreadable() }
    } catch {
      return { failed: true }
    }
  }

  /** Takes a whole scenario as it is, such as one from a file, and saves it if nothing is wrong. */
  function replace(team: Scenario) {
    const problems = validate(team)
    set(problems.length > 0 ? { team, problems } : { team, valid: team, problems, ...save(team) })
  }

  return {
    get saved() {
      return saved
    },
    replace,
    /** Takes the team as a screen has changed it. */
    change: (team: Scenario) => replace({ ...team, updatedAt: new Date().toISOString() }),
    /** Tries again to save what the browser refused, also when the team has a problem by now. */
    retry: () => saved.valid && set(save(saved.valid)),
    /** Call when another tab has changed the storage. */
    check() {
      let current: string | null
      try {
        current = storage().getItem(TEAM_KEY)
      } catch {
        return
      }
      if (current === seen) return
      if (current !== null) set(isUnsaved(saved) ? { conflict: true } : load())
      // This app never removes a team, so something else did. It is still on this page.
      else if (saved.team) set({ failed: true, conflict: false })
    },
    /** Keeps this tab's version. It replaces the other tab's as soon as it can be saved. */
    keepThis() {
      try {
        seen = storage().getItem(TEAM_KEY)
      } catch {} // saving will fail too, and say so
      saved = { ...saved, conflict: false }
      if (saved.team) replace(saved.team)
    },
    /** Drops this tab's changes for the version the other tab saved. */
    takeOther() {
      const other = load()
      const isThere = other.team || other.unreadable.some(({ key }) => key === TEAM_KEY)
      // Emptied or turned off since the question came up, so this tab has the only version left.
      set(isThere ? other : { conflict: false, failed: true })
    },
    /** Deletes data that was set aside. */
    forget({ key }: Unreadable) {
      if (!key.startsWith(UNREADABLE_KEY)) return
      try {
        storage().removeItem(key)
        set({ unreadable: findUnreadable() })
      } catch {} // it stays, and so does the notice about it
    },
  }
}
