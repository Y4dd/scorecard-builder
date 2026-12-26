import { render } from 'preact'
import { appName } from './copy/app.ts'
import { sampleScenario } from './data/sampleScenario.ts'
import { Compare } from './screens/Compare.tsx'
import './styles.css'

render(
  <main>
    <h1>{appName}</h1>
    <Compare scenario={sampleScenario} />
  </main>,
  document.getElementById('app') as HTMLElement,
)
