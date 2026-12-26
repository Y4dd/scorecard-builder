import { render } from 'preact'
import { appName } from './copy/app.ts'

render(
  <main>
    <h1>{appName}</h1>
  </main>,
  document.getElementById('app') as HTMLElement,
)
