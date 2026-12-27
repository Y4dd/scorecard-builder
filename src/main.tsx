// First, so that a component's own styles come after these and can change them.
import './themes/form.css'
import './styles.css'
import './shell.css'
import { render } from 'preact'
import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import { FileButtons } from './components/FileButtons.tsx'
import { MakeMine } from './components/MakeMine.tsx'
import { TeamLine } from './components/TeamLine.tsx'
import { Explanations } from './components/Term.tsx'
import { UnreadableNotice } from './components/UnreadableNotice.tsx'
import { appName, footerCopy, navCopy } from './copy/app.ts'
import { measuresCopy } from './copy/measures.ts'
import { peopleCopy } from './copy/people.ts'
import { plansCopy } from './copy/plans.ts'
import { sourcesCopy } from './copy/sources.ts'
import { teamCopy } from './copy/team.ts'
import { sampleScenario } from './data/sampleScenario.ts'
import { Compare } from './screens/Compare.tsx'
import { Measures } from './screens/Measures.tsx'
import { People } from './screens/People.tsx'
import { Plans } from './screens/Plans.tsx'
import { Sources } from './screens/Sources.tsx'
import { isUnsaved, openStore, type Saved } from './store/saved.ts'
import type { Scenario } from './types.ts'

/** The screens that change the team. */
const editors = { measures: Measures, people: People, plans: Plans }
const titles = {
  measures: measuresCopy.title,
  people: peopleCopy.title,
  plans: plansCopy.title,
  sources: sourcesCopy.title,
}
type Editor = keyof typeof editors
/** What the page shows. The sample and an own team are both on the Compare screen. */
type Place = 'sample' | 'compare' | keyof typeof titles

const isEditor = (name: string): name is Editor => Object.hasOwn(editors, name)

/** The address after the # picks the screen, so a link and a reload work without a server's help. */
function placeAt(hash: string, hasTeam: boolean): Place {
  const name = hash.slice(1)
  if (name === 'sources') return name
  if (!hasTeam || name === 'sample') return 'sample'
  return isEditor(name) ? name : 'compare'
}

/** Left to itself, a browser puts the scroll back before the other screen is there to scroll. */
// Again for each address, because in Playwright's WebKit a new one goes back to the default.
const scrollByHand = () => {
  history.scrollRestoration = 'manual'
}

const warnBeforeLeaving = (event: BeforeUnloadEvent) => event.preventDefault()

function App({ saved }: { saved: Saved }) {
  const { team, valid } = saved
  const [hash, setHash] = useState(location.hash)
  const [namesHidden, setNamesHidden] = useState(false)
  const place = placeAt(hash, team !== null)
  const heading = useRef<HTMLHeadingElement>(null)
  const top = useRef<HTMLHeadingElement>(null)
  const link = useRef<HTMLAnchorElement>(null)
  const name = useRef<HTMLInputElement>(null)
  /** Which comparison is behind the other screens, and how far down it was left. */
  const behind = useRef<{ place: Place; scroll: number } | null>(null)
  const last = useRef<Place>(place)
  /** "Make this mine" was just used, so the new team's name is the first thing to change. */
  const made = useRef(false)
  /** How many teams were put in place. */
  const [shown, setShown] = useState(0)

  const comparing = place === 'sample' || place === 'compare'
  const sampleShows =
    !valid || place === 'sample' || (place === 'sources' && behind.current?.place === 'sample')

  // Not in an effect that waits for the next frame: a change of address before that was missed.
  useLayoutEffect(() => {
    addEventListener('hashchange', () => {
      scrollByHand()
      if (last.current === 'sample' || last.current === 'compare') {
        behind.current = { place: last.current, scroll: scrollY }
      }
      setHash(location.hash)
    })
  }, [])

  const unsaved = isUnsaved(saved)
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
    store.replace(scenario)
    setShown(shown + 1)
    behind.current = null // so it opens at its top, not where the last one was left
    location.hash = 'compare'
  }

  const files = (
    <FileButtons saved={saved} store={store} sample={place === 'sample'} onOpen={show} />
  )
  const Screen = isEditor(place) ? editors[place] : null
  const compared = sampleShows ? sampleScenario : valid
  const back = sampleShows ? '#sample' : '#compare'
  return (
    <>
      <header>
        <h1 ref={top} tabIndex={-1}>
          {appName}
        </h1>
        {place === 'sample' && (
          <div class="screen-only">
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
        {place !== 'sample' && team && (
          <nav class="screen-only" aria-label={navCopy.label}>
            {Object.entries(navCopy.screens).map(([screen, title]) => (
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
      {place !== 'sample' && team && (
        <TeamLine team={team} saved={saved} store={store} field={name}>
          {files}
        </TeamLine>
      )}
      {/* Hidden, not removed, so coming back finds the sliders and the opened people as they were. */}
      <main class="compare" hidden={!comparing}>
        <Compare
          // Another team starts with its own weights, not with the moves made for the last one.
          key={`${sampleShows} ${shown}`}
          scenario={compared}
          own={sampleShows ? undefined : { problems: saved.problems, onChange: store.change }}
          namesHidden={namesHidden}
          onHideNames={setNamesHidden}
        />
      </main>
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
        <a ref={link} href={comparing ? '#sources' : back}>
          {comparing ? footerCopy.sources : footerCopy.back}
        </a>
        <a href={footerCopy.feedbackUrl}>{footerCopy.feedback}</a>
        {/* For every screen. Inside one, they would stay hidden with it. */}
        <Explanations />
      </footer>
    </>
  )
}

const store = openStore(() => localStorage, draw)
addEventListener('storage', store.check)

function draw(saved: Saved) {
  render(<App saved={saved} />, document.getElementById('app') as HTMLElement)
}

scrollByHand()
draw(store.saved)
