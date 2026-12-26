import { render } from 'preact'
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { ThemeMenu } from './components/ThemeMenu.tsx'
import { appName, footerCopy } from './copy/app.ts'
import { sampleScenario } from './data/sampleScenario.ts'
import { Compare } from './screens/Compare.tsx'
import { Sources } from './screens/Sources.tsx'
import './styles.css'
import './themes/form.css'
import './themes/plain.css'
import './themes/timetable.css'
import './themes/yearbook.css'

const SOURCES = '#sources'

/** Left to itself, a browser puts the scroll back before the other screen is there to scroll. */
// Again for each address, because in Playwright's WebKit a new one goes back to the default.
const scrollByHand = () => {
  history.scrollRestoration = 'manual'
}

/** The address after the # picks the screen, so a link and a reload work without a server's help. */
function App() {
  const [atSources, setAtSources] = useState(location.hash === SOURCES)
  const heading = useRef<HTMLHeadingElement>(null)
  const top = useRef<HTMLHeadingElement>(null)
  const link = useRef<HTMLAnchorElement>(null)
  /** How far down Compare was left. Null when the page was opened at the sources. */
  const left = useRef<number | null>(null)
  const opening = useRef(true)

  useEffect(() => {
    addEventListener('hashchange', () => {
      scrollByHand()
      const next = location.hash === SOURCES
      if (next) left.current = scrollY
      setAtSources(next)
    })
  }, [])

  useLayoutEffect(() => {
    document.title = atSources ? `${footerCopy.sources} · ${appName}` : appName
    if (opening.current) {
      opening.current = false
      return
    }
    scrollTo(0, atSources ? 0 : (left.current ?? 0))
    // A keyboard goes on from the top of the sources, and on the way back from the link that led there,
    // or from the top of the page if none did.
    const back = left.current === null ? top : link
    const next = atSources ? heading : back
    next.current?.focus({ preventScroll: true })
  }, [atSources])

  return (
    <>
      <header>
        <h1 ref={top} tabIndex={-1}>
          {appName}
        </h1>
        <ThemeMenu />
      </header>
      {/* Hidden, not removed, so coming back finds the sliders and the opened people as they were. */}
      <main hidden={atSources}>
        <Compare scenario={sampleScenario} />
      </main>
      {atSources && (
        <main class="sources">
          <Sources heading={heading} />
        </main>
      )}
      <footer class="screen-only">
        <a ref={link} href={atSources ? '#compare' : SOURCES}>
          {atSources ? footerCopy.back : footerCopy.sources}
        </a>
        <a href={footerCopy.feedbackUrl}>{footerCopy.feedback}</a>
      </footer>
    </>
  )
}

scrollByHand()
render(<App />, document.getElementById('app') as HTMLElement)
