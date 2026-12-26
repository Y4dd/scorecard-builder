import { render } from 'preact'
import { ThemeMenu } from './components/ThemeMenu.tsx'
import { appName } from './copy/app.ts'
import { sampleScenario } from './data/sampleScenario.ts'
import { Compare } from './screens/Compare.tsx'
import './styles.css'
import './themes/form.css'
import './themes/plain.css'
import './themes/timetable.css'
import './themes/yearbook.css'

render(
  <>
    <header>
      <h1>{appName}</h1>
      <ThemeMenu />
    </header>
    <main>
      <Compare scenario={sampleScenario} />
    </main>
  </>,
  document.getElementById('app') as HTMLElement,
)
