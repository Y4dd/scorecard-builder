import * as v from 'valibot'
import { type Problem, validate } from '../logic/validate.ts'
import type { Scenario } from '../types.ts'
import { readScenario } from './read.ts'

/** Starts every key this app stores, because all of the account's Pages sites share one storage. */
export const PREFIX = 'scorecard-builder:'
export const TEAM_KEY = `${PREFIX}team`
/** Followed by the time at which data that couldn't be read was set aside. */
export const UNREADABLE_KEY = `${PREFIX}unreadable:`

/** Not in the team itself, or a copy would never be the same as the team. */
export const COPY_KEY = `${PREFIX}last-copy`

const lastCopy = v.object({
  how: v.picklist(['downloaded', 'opened']),
  /** When that was. */
  at: v.pipe(v.string(), v.isoTimestamp()),
  /** The `updatedAt` of the version in the file. */
  updatedAt: v.string(),
})
/** The last file that this team went to or came from. */
export type LastCopy = v.InferOutput<typeof lastCopy>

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
  /** Its last finished version without problems, so without a value that somebody is still typing: what
   * Compare shows. */
  valid: Scenario | null
  /** What has to change before `team` can be saved. */
  problems: Problem[]
  /** The browser didn't keep the last valid version. True until a save works. */
  failed: boolean
  /** Another tab has saved a version too, and this one waits for `keepThis` or `takeOther`. */
  conflict: boolean
  unreadable: Unreadable[]
  /** Only for the reminder to download a copy, so it is null when it can't be read. */
  copy: LastCopy | null
}

/** Whether closing the page would lose something. */
export const isUnsaved = ({ team, problems, failed, conflict }: Saved) =>
  team !== null && (problems.length > 0 || failed || conflict)

/** Whether `team` has a value without a problem that somebody is still typing, so `valid` lacks it. */
export const isPending = ({ team, valid, problems }: Saved) =>
  problems.length === 0 && team !== valid

export type Store = ReturnType<typeof openStore>

/**
 * The person's own team in the browser's storage. `storage` is asked for each time, because a browser
 * can refuse even that. Without it, the team lives in memory. Opening writes nothing.
 */
export function openStore(storage: () => Storage, onChange: (saved: Saved) => void) {
  /** The stored text this tab last read or wrote. It never overwrites any other. */
  let seen: string | null = null
  let saved = load()
  /** While somebody types in a field: how everything was before that. */
  let before: Saved | null = null

  function load(): Saved {
    const nothing = { problems: [], failed: false, conflict: false }
    try {
      seen = storage().getItem(TEAM_KEY)
      const read = seen === null ? null : readScenario(seen)
      const team = read?.ok ? read.scenario : null
      return { ...nothing, team, valid: team, unreadable: findUnreadable(), copy: findCopy() }
    } catch {
      return { ...nothing, team: null, valid: null, unreadable: [], copy: null } // the first save will say so
    }
  }

  function findCopy(): LastCopy | null {
    try {
      return v.parse(lastCopy, JSON.parse(storage().getItem(COPY_KEY) ?? 'null'))
    } catch {
      return null
    }
  }

  /** Whether the storage has this tab's last valid version, and not another tab's or an older one. */
  // shortcut: also true after "This tab's" while that version has a problem, so the other team's record can
  // end up here and the reminder says "changed since", compare with the stored text if anyone meets that
  const isStored = () => !saved.failed && !saved.conflict

  /** Call only while the team is stored too, or the record would end up beside another one. */
  function storeCopy() {
    try {
      if (saved.copy) storage().setItem(COPY_KEY, JSON.stringify(saved.copy))
      else storage().removeItem(COPY_KEY)
    } catch {} // it is still known on this page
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
    storeCopy()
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

  /** Takes a scenario as it is, and saves it if nothing is wrong. */
  function put(team: Scenario) {
    const problems = validate(team)
    set(problems.length > 0 ? { team, problems } : { team, valid: team, problems, ...save(team) })
  }

  /** The last valid version from before the typing, saved again if `keep` has put another in its place. */
  const untyped = ({ valid }: Saved): Partial<Saved> =>
    valid && valid !== saved.valid ? { valid, ...save(valid) } : {}

  /** Saves what is typed so far, or takes back what was saved of it if it has a problem by now. */
  function keep() {
    if (!before) return
    if (saved.team && isPending(saved)) put(saved.team)
    else if (saved.problems.length > 0 && saved.valid !== before.valid) set(untyped(before))
  }

  return {
    get saved() {
      return saved
    },
    /**
     * Call before each change that is typed. Until `leave`, changes stay out of `valid` and the storage,
     * because half a value can be valid too: 1 on the way to 120.
     */
    // shortcut: a browser that crashes loses what was typed in the field in use, though the line under the
    // header says "Saved" by then, save it under a key of its own if anyone meets that
    typing() {
      before ??= saved
    },
    /** Call when the page may be gone soon, while the field stays in use. */
    keep,
    /** Call when the field is left, or its value finished in another way. */
    leave() {
      keep()
      before = null
    },
    /** Takes back what was typed since the field was entered, or since a value in it was finished. */
    undo() {
      if (!before) return
      const { team, problems } = before
      set({ team, problems, ...untyped(before) })
      before = null
    },
    /** Puts another team in place, such as one from a file. */
    replace(team: Scenario) {
      saved = { ...saved, copy: null }
      put(team)
    },
    /** Remembers that the last version without problems is in a file now. */
    // shortcut: a page isn't told whether a download was kept, so one that was canceled counts too, ask
    // the person if that ever misleads anyone
    noteCopy(how: LastCopy['how']) {
      if (!saved.valid) return
      set({ copy: { how, at: new Date().toISOString(), updatedAt: saved.valid.updatedAt } })
      if (isStored()) storeCopy()
    },
    /** Takes the team as a screen has changed it. */
    change(team: Scenario) {
      const next = { ...team, updatedAt: new Date().toISOString() }
      if (before) set({ team: next, problems: validate(next) })
      else put(next)
    },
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
      if (current === seen) {
        if (isStored()) set({ copy: findCopy() })
        return
      }
      if (current !== null) {
        if (isUnsaved(saved) || isPending(saved)) return set({ conflict: true })
        // shortcut: half a value that `keep` saved stays if the other tab built on it, note what was typed
        // instead of the version before it if anyone meets that
        before = null
        set(load())
      }
      // This app never removes a team, so something else did. It is still on this page.
      else if (saved.team) set({ failed: true, conflict: false })
    },
    /** Keeps this tab's version. It replaces the other tab's as soon as it can be saved. */
    keepThis() {
      try {
        seen = storage().getItem(TEAM_KEY)
      } catch {} // saving will fail too, and say so
      saved = { ...saved, conflict: false }
      if (saved.team) put(saved.team)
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
