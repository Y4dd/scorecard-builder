# Architecture

The one place the stack and code layout are defined. Phase files link here rather than restating it. Change it by proposing the change and logging it in `PLAN.md`.

## Stack

Versions are pinned exactly. "Checked" means the license was read from the library's own LICENSE file at kickoff.

| Concern | Choice | Why | License |
|---|---|---|---|
| Language | TypeScript 7.1.2 | Type check only; Vite and Node strip the types | Apache-2.0, checked |
| Build | Vite 7.3.8 | Vite 8 needs lightningcss (MPL-2.0). 7 still gets security patches; move when it stops. The Pages sub-path works (P0-T5) | MIT, checked |
| UI | Preact 11.3.0, no Vite preset | One package; React needs six. The preset pulls in a CC-BY license, so edits reload the whole page instead | MIT, checked |
| Chart | None: our own SVG plus the data table | Ten paired bars are simple. Recharts brings 41 packages and needs React. Proved in P0-T4 | - |
| CSV | Papa Parse 5.7.2, @types/papaparse 5.5.3 | Handles quotes and delimiters. Column errors are our code | MIT, checked |
| Saved-data and file validation | Valibot 1.6.0 | No dependencies; errors name the field | MIT, checked |
| Font | Public Sans through @fontsource-variable/public-sans 5.3.1, self-hosted | No request to another origin. It belongs to Form, the app's theme | OFL-1.1, checked |
| Routing, storage, sliders, print | The platform: URL hash, localStorage, range inputs, print CSS | No library needed | - |
| Unit tests | `node --test` on Node 26.8.1, @types/node 26.6.12 | Runs `.ts` files directly, but not `.tsx`, so screens are tested end to end | - |
| End to end | @playwright/test 1.66.1 | Chromium, Firefox and WebKit. Playwright makes PDFs in Chromium and Edge only; the Firefox print test drives Firefox over WebDriver BiDi (P0-T4) | Apache-2.0, checked |
| Reading a printed page | pdfjs-dist 6.5.438 | Print tests read each page's text, where it stands, and the colors on it, from Chromium's and Firefox's PDFs. Only for tests. It brings @napi-rs/canvas (MIT) for drawing, which the tests don't use | Apache-2.0, checked |
| Accessibility | accessibility-checker-engine 4.0.36 | axe-core is MPL-2.0. Its coverage against axe-core is unknown | Apache-2.0, checked |
| Lint and format | @biomejs/biome 2.6.12 | One tool; typescript-eslint doesn't support TypeScript 7 yet | MIT or Apache-2.0, checked |
| Hosting | GitHub Pages, released by hand | Free for a public repository | - |

## Code layout

```
src/
  main.tsx     the page around the screens: header, footer, and which screen the address shows
  types.ts     the core types
  logic/       pure and tested: scores, payouts, the comparison, weights, rounding, what a team must hold
  store/       saving, migrations, reading a team's file or a CSV file, downloads
  data/        sampleScenario.ts
  copy/        all user-facing text, one file per screen or panel
  screens/     Compare (opens first), Measures, People, Plans, Scores, Summary, Sources
  components/  the parts of the screens, such as the sliders, the chart and the fields
  styles.css   layout and parts, using the variables a theme sets. A newer screen or component has its own
               CSS file beside it
  shell.css    the header's links, and the lines under the header
  themes/      form.css: every color, font and size
e2e/           Playwright specs, helpers and fixtures
scripts/       the license notices, the release gate, and `npm run status` and `npm run task`
```

## Data rule in the build
The built page carries a content security policy in a meta tag, because no way to set response headers on Pages was found: GitHub users [ask for one](https://github.com/orgs/community/discussions/54257), and the live page sends no policy header (2026-12-26). It starts from "allow nothing" and opens only the site's own scripts, styles, fonts and images, with connections and form posts blocked. The policy can't stop a link or a page navigation, so an e2e test also fails on any request to another origin. Checked in all three engines and real Safari in P0-T5; file export still works. Development runs without the policy, because Vite's live reload needs a connection.

## License notices
The build writes `third-party-notices.txt`: the name, version and license text of every package it took code, a font or a stylesheet from (`scripts/notices.mts`). It fails on a package without a license text or with a license outside the rule, and on a bundled file it can't place. It also carries Vite's notice, for the helper that Vite adds because Papa Parse isn't an ES module.

## The simulated input
Tests drive the app the way a person would, without one:
- **Fixture scenarios** placed in storage, or loaded through file import, before the page opens.
- **CSV fixtures** picked through the real import control.
- **Playwright helpers** that move a slider, type in a cell, pick a file and read every payout on screen.

They live in `e2e/`. Built in P0-T6. A value that is typed counts only once its field is left, so a test presses Tab or Enter before it reads the results or the storage.

## Core types
They are in [`src/types.ts`](../src/types.ts). How weights and scores are held, and why, is in [`decisions/phase-0.md`](decisions/phase-0.md), P0-T1.
