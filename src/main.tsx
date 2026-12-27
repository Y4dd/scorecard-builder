// First, so that a component's own styles come after these and can change them.
import './themes/form.css'
import './styles.css'
import './shell.css'
import { render } from 'preact'
import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import { isUndo } from './components/Field.tsx'
import { FileButtons } from './components/FileButtons.tsx'
import { Leftovers } from './components/Leftovers.tsx'
import { MakeMine } from './components/MakeMine.tsx'
import { TeamLine } from './components/TeamLine.tsx'
import { Explanations } from './components/Term.tsx'
import { UnreadableNotice } from './components/UnreadableNotice.tsx'
import { appName, footerCopy, navCopy, privacy } from './copy/app.ts'
import { hideNames } from './copy/compare.ts'
import { leftoversCopy } from './copy/leftovers.ts'
import { measuresCopy } from './copy/measures.ts'
import { peopleCopy } from './copy/people.ts'
import { plansCopy } from './copy/plans.ts'
import { scoresCopy } from './copy/scores.ts'
import { sourcesCopy } from './copy/sources.ts'
import { summaryCopy } from './copy/summary.ts'
import { teamCopy } from './copy/team.ts'
import { sampleScenario } from './data/sampleScenario.ts'
import { leftovers } from './logic/leftovers.ts'
import { Compare } from './screens/Compare.tsx'
import { Measures } from './screens/Measures.tsx'
import { useMoves } from './screens/moves.ts'
import { People } from './screens/People.tsx'
import { Plans } from './screens/Plans.tsx'
import { Scores } from './screens/Scores.tsx'
import { Sources } from './screens/Sources.tsx'
import { Summary } from './screens/Summary.tsx'
import { isPending, isUnsaved, openStore, type Saved } from './store/saved.ts'
import type { Scenario } from './types.ts'

/** The screens that change the team. */
const editors = { measures: Measures, people: People, plans: Plans }
const titles = {
  measures: measuresCopy.title,
  people: peopleCopy.title,
  plans: plansCopy.title,
  scores: scoresCopy.title,
  'sample-scores': scoresCopy.title,
  summary: summaryCopy.title,
  'sample-summary': summaryCopy.title,
  sources: sourcesCopy.title,
}
type Editor = keyof typeof editors
/**
 * What the page shows. A screen that only shows is there for the sample too, at an address of its own that
 * starts with "sample". Compare's is just that word.
 */
type Place = 'sample' | 'compare' | keyof typeof titles

const sampleScreens = {
  sample: navCopy.screens.compare,
  'sample-scores': navCopy.screens.scores,
  'sample-summary': navCopy.screens.summary,
}

/** What is entered after each. After the plans comes the comparison, which every screen links to. */
const nextOf: Partial<Record<Place, 'people' | 'plans'>> = { measures: 'people', people: 'plans' }

const isEditor = (name: string): name is Editor => Object.hasOwn(editors, name)

/** The address after the # picks the screen, so a link and a reload work without a server's help. */
function placeAt(hash: string, hasTeam: boolean): Place {
  const name = hash.slice(1)
  if (name === 'sources') return name
  const sample = !hasTeam || name.startsWith('sample')
  if (name.endsWith('scores')) return sample ? 'sample-scores' : 'scores'
  if (name.endsWith('summary')) return sample ? 'sample-summary' : 'summary'
  if (sample) return 'sample'
  return isEditor(name) ? name : 'compare'
}

/** Left to itself, a browser puts the scroll back before the other screen is there to scroll. */
// Again for each address, because in Playwright's WebKit a new one goes back to the default.
const scrollByHand = () => {
  history.scrollRestoration = 'manual'
}

/** As wide as a phone held upright, as in shell.css. */
const phone = matchMedia('(max-width: 479px)')

/** What is still being typed is saved first, so the browser asks only if that fails or it has a problem. */
function warnBeforeLeaving(event: BeforeUnloadEvent) {
  store.keep()
  if (isUnsaved(store.saved)) event.preventDefault()
}

function App({ saved }: { saved: Saved }) {
  const { team, valid } = saved
  const [hash, setHash] = useState(location.hash)
  const [namesHidden, setNamesHidden] = useState(false)
  const [onPhone, setOnPhone] = useState(phone.matches)
  const place = placeAt(hash, team !== null)
  const heading = useRef<HTMLHeadingElement>(null)
  const top = useRef<HTMLHeadingElement>(null)
  const link = useRef<HTMLAnchorElement>(null)
  const name = useRef<HTMLInputElement>(null)
  /** Which comparison is behind the other screens, and how far down it was left. */
  const behind = useRef<{ place: Place; scroll: number } | null>(null)
  const last = useRef<Place>(place)
  /** The screen that led to the sources was one of the sample's, so they lead back to the sample. */
  const fromSample = useRef(false)
  /** "Make this mine" was just used, so the new team's name is the first thing to change. */
  const made = useRef(false)
  /** How many teams were put in place. */
  const [shown, setShown] = useState(0)

  const comparing = place === 'sample' || place === 'compare'
  const summary = place === 'summary' || place === 'sample-summary'
  const scoring = place === 'scores' || place === 'sample-scores'
  /** Nothing is edited here, and it prints the Summary. */
  const onlyShows = comparing || scoring || summary
  const onSample = place.startsWith('sample')
  const sampleShows = !valid || onSample || (place === 'sources' && fromSample.current)

  // Not in an effect that waits for the next frame: a change of address before that was missed.
  useLayoutEffect(() => {
    addEventListener('hashchange', () => {
      scrollByHand()
      if (last.current === 'sample' || last.current === 'compare') {
        behind.current = { place: last.current, scroll: scrollY }
      }
      fromSample.current = last.current.startsWith('sample')
      setHash(location.hash)
    })
    phone.addEventListener('change', () => setOnPhone(phone.matches))
  }, [])

  const unsaved = isUnsaved(saved) || isPending(saved)
  // With the change itself. An effect waits for the next frame, and leaving before that didn't ask.
  useLayoutEffect(() => {
    if (!unsaved) return
    addEventListener('beforeunload', warnBeforeLeaving)
    return () => removeEventListener('beforeunload', warnBeforeLeaving)
  }, [unsaved])

  useLayoutEffect(() => {
    document.title = comparing ? appName : `${titles[place]} · ${appName}`
    const from = last.current
    last.current = place
    if (from === place) return // the page has just opened
    const back = comparing && behind.current?.place === place
    scrollTo(0, back ? (behind.current?.scroll ?? 0) : 0)
    // A keyboard goes on from the top of a screen, and on the way back from the sources from the link
    // that led there, or from the top of the page if none did.
    let next: { current: HTMLElement | null } = comparing ? top : heading
    if (back && from === 'sources') next = link
    // From another screen's address, that screen is there for a moment before the comparison.
    if (made.current && comparing) {
      next = name
      made.current = false
    }
    next.current?.focus({ preventScroll: true })
  }, [place])

  /** Shows a whole new team on the Compare screen. */
  function show(scenario: Scenario) {
    // From Compare itself, the screen stays, and nothing else would lead up from a phone's last buttons.
    // Before the team, which is drawn at once and can ask for the focus itself.
    scrollTo(0, 0)
    top.current?.focus({ preventScroll: true })
    store.replace(scenario)
    setShown(shown + 1)
    behind.current = null // so it opens at its top, not where the last one was left
    location.hash = 'compare'
  }

  /** They leave a phone's first screen to what the person came for. Not while the team is only on this page:
   * then a copy may be the one way to keep it. */
  const filesLast = onPhone && !saved.failed && !saved.conflict
  const files = <FileButtons saved={saved} store={store} sample={onSample} onOpen={show} />
  const Screen = isEditor(place) ? editors[place] : null
  const compared = sampleShows ? sampleScenario : valid
  // Before anything is worked out, so no screen that only shows has a hidden name.
  const visible = namesHidden ? hideNames(compared) : compared
  const names = { hidden: namesHidden, onChange: setNamesHidden }
  // Another team starts with its own weights, not with the moves made for the last one.
  const whose = `${sampleShows} ${shown}`
  const moves = useMoves(compared, whose)
  const back = sampleShows ? '#sample' : '#compare'
  const next = nextOf[place]
  /** About to decide whether to enter a team. The promise is then beside that button, not in the footer. */
  const newcomer = onSample && !team
  return (
    <>
      <header class={onlyShows ? 'screen-only' : undefined}>
        <h1 ref={top} tabIndex={-1}>
          {appName}
        </h1>
        {onSample && (
          <div class="screen-only">
            {newcomer && <p>{privacy}</p>}
            {team && <a href="#compare">{teamCopy.back}</a>}
            {files}
            <MakeMine
              team={team}
              onMake={(scenario) => {
                made.current = true
                show(scenario)
              }}
            />
          </div>
        )}
        {(onSample || team) && (
          <nav class="screen-only" aria-label={navCopy.label}>
            {Object.entries(onSample ? sampleScreens : navCopy.screens).map(([screen, title]) => (
              <a
                key={screen}
                href={`#${screen}`}
                aria-current={screen === place ? 'page' : undefined}
              >
                {title}
              </a>
            ))}
          </nav>
        )}
      </header>
      {saved.unreadable.map((item) => (
        <UnreadableNotice key={item.key} item={item} store={store} />
      ))}
      {!onSample && team && (
        <TeamLine
          team={team}
          saved={saved}
          store={store}
          field={name}
          showsResults={onlyShows}
          weightsMoved={onlyShows && !sampleShows && moves.moved}
          namesHidden={namesHidden && !Screen}
        >
          {!filesLast && files}
          {/* Not where a team is typed in: there it would come and go above the field in use. */}
          {/* Of what is typed in, also when it can't be saved: it leads to what is left to replace. */}
          {onlyShows && <Leftovers team={team} />}
        </TeamLine>
      )}
      {/* Hidden, not removed, so coming back finds the sliders and the opened people as they were. */}
      <main class="compare" hidden={!comparing}>
        <Compare
          key={whose}
          scenario={visible}
          own={
            sampleShows
              ? undefined
              : {
                  blocked: saved.problems.length > 0,
                  // To the team as it is stored, which has the names even when they are hidden.
                  onApply: (weights) =>
                    store.change({
                      ...compared,
                      measures: compared.measures.map((measure, i) => ({
                        ...measure,
                        weightTenths: weights[i],
                      })),
                    }),
                }
          }
          moves={moves}
          names={names}
        />
      </main>
      {/* On paper it takes the place of every screen that only shows. */}
      {onlyShows && (
        <main class={summary ? 'summary' : 'summary paper-only'}>
          <Summary
            heading={heading}
            scenario={visible}
            sample={sampleShows}
            stale={!sampleShows && saved.problems.length > 0}
            // From the team with its names, because a sample's name counts too.
            leftover={sampleShows ? [] : leftoversCopy.parts(leftovers(compared))}
            moves={moves}
            names={names}
            open={summary}
          />
        </main>
      )}
      {scoring && (
        <main class="scores screen-only">
          <Scores
            heading={heading}
            scenario={visible}
            sample={sampleShows}
            stale={!sampleShows && saved.problems.length > 0}
            moves={moves}
            names={names}
          />
        </main>
      )}
      {Screen && team && (
        <main class={place}>
          <Screen
            heading={heading}
            scenario={team}
            problems={saved.problems}
            onChange={store.change}
          />
        </main>
      )}
      {place === 'sources' && (
        <main class="sources">
          <Sources heading={heading} back={back} />
        </main>
      )}
      <footer class="screen-only">
        {next && <a href={`#${next}`}>{footerCopy.next(navCopy.screens[next])}</a>}
        <a ref={link} href={comparing ? '#sources' : back}>
          {comparing ? footerCopy.sources : footerCopy.back}
        </a>
        <a href={footerCopy.feedbackUrl}>{footerCopy.feedback}</a>
        {!onSample && team && filesLast && files}
        {!newcomer && <p>{privacy}</p>}
        {/* For every screen. Inside one, they would stay hidden with it. */}
        <Explanations />
      </footer>
    </>
  )
}

/** A click on something that acts leaves the field in use only once it has worked. Leaving one can add or take
 * away a line and draws the results with what was typed, so what is below would move from under the pointer in
 * the middle of the click. */
function stayInField(event: MouseEvent) {
  const typing = document.activeElement?.matches(TEXT_FIELD)
  const acts = 'button, a, .check, .hide-names, .opens'
  if (typing && (event.target as Element).closest(acts)) event.preventDefault()
}

const store = openStore(() => localStorage, draw)
addEventListener('storage', store.check)

/** Every field for the team's names and figures. A menu isn't one: each of its choices is a whole value. */
const TEXT_FIELD = 'input[type="text"]'
const isInUse = ({ target }: Event) => target === document.activeElement
const isOn = ({ target }: Event, selector: string) =>
  target instanceof Element && target.matches(selector)

// On the way down, so before the field changes the team.
const down = { capture: true }
addEventListener(
  'input',
  (event) => {
    if (isInUse(event) && isOn(event, TEXT_FIELD)) store.typing()
  },
  down,
)
// What finishes a value. A click does it before the button acts, because the field keeps the focus until then
// (stayInField), and another address before the field is gone with its screen.
addEventListener(
  'click',
  (event) => {
    // Looking up a word changes nothing, so the typing goes on.
    if (!isInUse(event) && !isOn(event, 'input, .term')) store.leave()
  },
  down,
)
// A checkbox is ticked before its click is told, and the page drawn in between would untick it.
addEventListener('change', (event) => !isOn(event, TEXT_FIELD) && store.leave())
addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.isComposing) store.leave()
  // shortcut: the team's name isn't a TextField, so once a click that keeps it in use has finished it, Escape does
  // nothing there, make it one if anyone meets that
  if (isUndo(event)) store.undo()
})
addEventListener('hashchange', store.leave)
// When another window takes the focus from this one, the field is still the one in use here.
addEventListener('focusout', (event) => (isInUse(event) ? store.keep() : store.leave()))
// The page may not come back from these, or is printed as it is.
for (const type of ['pagehide', 'beforeprint']) addEventListener(type, store.keep)
document.addEventListener('visibilitychange', () => document.hidden && store.keep())

function draw(saved: Saved) {
  render(<App saved={saved} />, document.getElementById('app') as HTMLElement)
}

addEventListener('mousedown', stayInField)
scrollByHand()
draw(store.saved)
