# Phase 0: findings

## P0-T2: Stack and the real check (2026-12-26)

**What `check` runs, in order:** `tsc` (type check only), `biome ci --error-on-warnings` (lint and format), `node --test` on `src/**/*.test.ts`, then on `scripts/*.test.mts`. `npx biome check --write` fixes format.

**Tried in a clean clone on Windows:** `npm ci` set `core.hooksPath` to `.githooks`, `check` passed and `build` wrote `dist/`. A planted type error, lint error, format error, failing test (in a nested folder) and MPL-2.0 license each failed `check` at its own step.

**Licenses:** `scripts/licenses.test.mts` reads every package in the lockfile, other platforms' included. Today: MIT, Apache-2.0, `MIT OR Apache-2.0`, ISC, BSD-3-Clause, and OFL-1.1 for the font. It doesn't see code a package bundles inside itself.

**For later tasks:**
- `tsc` and Biome look only at `src/`, `scripts/`, `e2e/` and root files, so a run in the main folder skips `.claude/worktrees/`.
- Imports need the file extension (`./rounding.ts`), because Node runs the files as they are.
- `e2e` builds the site and serves `dist/` on a port derived from the folder's path, so sessions testing at once don't share a server.
- A new PC needs `npx playwright install chromium firefox webkit` once.
- Vite's `base` is still `/`. P0-T5 sets the Pages sub-path.
- npm 11.19.0 warns that esbuild's install script isn't approved. It was left unapproved; install and build work.
- A checkout made before this needs `npm ci`, or the pre-push hook's `check` fails.

## P0-T3: CI, the gated release and real Safari (2026-12-26)

**Real Safari: yes, on GitHub's `macos-15` machines, and it runs in every release.** Not on `macos-26`, where Safari never draws the page.

### CI and the release
- **CI** (`.github/workflows/ci.yml`) runs `check` and `e2e` in three engines on every push to `main`, docs-only pushes included, because the release needs a passed run for its exact commit. The trial took [58 seconds](https://github.com/Y4dd/scorecard-builder/actions/runs/51924284718), 37 of them installing browsers.
- **The release** (`.github/workflows/release.yml`) starts only by hand and takes a full commit SHA, so what goes live is the commit the user approved even if `main` has moved. It has three jobs: `gate`, `build` (which also opens the build in real Safari) and `deploy`. Only `deploy` can write to Pages.
- **The gate** (`scripts/ci-passed.mts`) accepts a commit only if `ci.yml` passed on it as a push to `main`. In a [trial on GitHub's runner](https://github.com/Y4dd/scorecard-builder/actions/runs/51924284675), in a workflow with no publish step or Pages permission, it refused a commit on `main` from before CI existed, and one whose CI was still running on another branch. Run again on this PC after that CI had passed, it still refused. Unit tests cover a failed run and an unfinished one.
- `scripts/workflows.test.mts` fails `check` if the release gets another trigger, can get past a refusal, or if another workflow gets a write permission or an action isn't pinned to a commit. Each was tried with a planted fault.
- **Not run yet:** the release workflow itself. Its `build` job passed as a [copy in a temporary workflow](https://github.com/Y4dd/scorecard-builder/actions/runs/51926024995), with the final Safari script; the gate script ran in the trial above. `deploy` is new in P0-T5.

### Real Safari: what was measured
`e2e/safari.mts` serves the build, opens it through SafariDriver with plain WebDriver requests (no new dependency), and checks that the app rendered some text and that a screenshot differs from an empty page. It names no text, so a changed screen can't break it.

| Machine | Safari | Sessions that drew the page |
|---|---|---|
| `macos-15` (15.8.3) | 27.2 | 50 of 50, five in a row on each of 10 machines |
| `macos-26` (26.7.3) | 27.2 | 0 of 50, on 10 machines: 49 loaded the page but drew nothing, and once SafariDriver didn't answer |

- The `macos-26` fault is [reported and open](https://github.com/actions/runner-images/issues/15474). The page's text is all there, so a test that only reads the page would pass.
- **Safari sometimes starts too slowly.** SafariDriver gives up after 30 seconds, which happened on 1 of 36 fresh `macos-15` machines ([run](https://github.com/Y4dd/scorecard-builder/actions/runs/51925088364)). It fails safe: the release stops before publishing. **Re-run the failed job**, which gets a fresh machine. Trying again on the same machine isn't worth building: when Safari was [frozen past the limit on purpose](https://github.com/Y4dd/scorecard-builder/actions/runs/51925706914), the second try failed too, on both machines.
- **Time:** the whole `build` job takes 30 to 43 seconds, 10 to 16 of them in Safari ([20 fresh machines, all passed](https://github.com/Y4dd/scorecard-builder/actions/runs/51925322032)). A first session on a fresh machine took 8 to 17 seconds, the later ones 1 to 10.

### What Safari let a test do
Tried on `macos-15` with a throwaway page and a second local server standing in for another origin, so P0-T5 and P0-T6 can plan on it.

| Tried | Result |
|---|---|
| Fetch, beacon, image and form post to another origin | All four arrive without a policy, and none with one like the planned one |
| Exporting a file | Lands in `~/Downloads`, with the policy and without. Use a new file name each time: a second export under the same name showed no new file |
| Moving a slider with the arrow keys, phone width (375 px) | Work |
| Picking a file | Half works: the page gets the name and size, but reading the contents fails with "The I/O read operation failed", from four different folders. So import can't be tested by picking a file |
| `localStorage` | Survives a reload, but every session starts empty |

### What it can't cover
- **Printing:** SafariDriver has no print command, so the one-page printout in Safari can't be automated this way.
- **Safari's seven-day deletion** and anything else that needs saved data to outlive a session.
- **Safari on an iPhone or iPad.** Phone width only narrows a desktop window.
- **Other Safari versions:** only the one on GitHub's image, which GitHub changes without notice. That is how `macos-26` broke, so an image update could stop a release until the script or the machine label changes.
- **JavaScript errors** on the page: plain WebDriver doesn't report them, so the script would miss one on a page that still renders.

### For P0-T5
- **Pages is off** in the repository settings. It must be on, with "GitHub Actions" as the source, before a release can run. Then check that the `github-pages` environment only allows deploys from `main`: a release started from another branch would use that branch's own gate.
- Vite's `base` is still `/`. Once it is the sub-path, `e2e/safari.mts` must open that path too.
- To try something in Safari without a release, push a temporary branch with a workflow that runs on that branch, on `macos-15`.

## P0-T8: Check the evidence (2026-12-26)
The result is [`../evidence.md`](../evidence.md): 29 sources checked, 11 of them as a free paper or article and 18 as an abstract, and 7 dropped. No course readings were shared, so none were used.

### What happened to each rule
No rule lost its support. Two got narrower wording and one checklist question changed.

| Rule | Result | What it means for the design |
|---|---|---|
| R1. Explain losses | Stronger: two field studies of pay cuts and pay freezes were added (Greenberg 1990, Schaubroeck 1994) | The studies tested people explaining a decision and how it was made. The app's reason helps a manager explain a loss; it isn't the explanation, and the copy must not promise calmer reactions |
| R2. Warn when only volume is paid | Still mixed. Freeman 2021 adds direct support; three reviews of incentives in general show no average harm to quality | Keep the warning, worded as "can", never "will" |
| R3. A replay, not a forecast | Stronger: in Freeman 2021 results rose sharply after the plan changed. In Sandvik 2021 they barely moved among those who stayed | Compare can give two reasons a replay isn't a forecast: one period is noisy, and people may work differently |
| R4. Show the working | Two more surveys, still only correlations | No change |
| R5. No hidden cliffs | Contested. The best field study of a threshold bonus found it paid off | Keep the optional minimum and the near-miss marks as disclosure. The copy must not call thresholds bad, and "off for new plans" is now listed as this tool's convention |

### Corrections that matter most
- **The scoring model isn't "a long-standing OBM method".** It is adapted from the objective matrix, which came from productivity measurement. Treating that as the same method as Abernathy's performance matrix is this task's reading, not a sourced fact. By the one source that gives the scale (Dewi 2020, a secondary source), the matrix gives current performance 3 out of 10; this app gives the baseline 0. So the words that explain "baseline" (P1-T6) and the Measures screen (P2-T3) should say that a result at the baseline earns nothing on that measure, and that the baseline is where earning starts, not necessarily the team's usual result.
- **"Would feedback alone do the job, without pay?"** went further than its source, which tested feedback on one part of a task beside pay on another. The checklist now asks "Could this measure get feedback instead of pay?"
- **The two feedback-frequency studies didn't disagree.** By OpenAlex's copy of its abstract, Johnson 2008 compared feedback with none, not how often it is given. The app still makes no claim about frequency.
- **Larkin 2014** is about an accelerating commission, not a bonus.
- **The scorecard-pay limit** now rests on Griffith & Neely 2009 and Ittner 2003, which studied scorecards tied to pay. By OpenAlex's copy of its abstract, Griffin 2019 studied scorecard feedback and a lottery.
- **The item listed as unverified**, Abernathy's twelve-organization study, stays unusable: it is a book chapter with no readable copy found, so it is dropped.
- **"Bigger bonuses work better"** stays off limits. Its old source, Bucklin & Dickinson 2001, is dropped; Kim 2022 now carries the point.

### What the OBM literature adds
Searched on 2026-12-26: titles in the *Journal of Organizational Behavior Management* through Crossref and OpenAlex, and the web. OpenAlex limited some searches, so a relevant paper may have been missed.
- **R1, R3, R4:** no OBM study found for or against.
- **R2:** practitioner advice agrees (Abernathy 2002 and 2012). In one field study, Bateman & Ludwig 2004, errors fell after they got their own goal and money, though they also fell somewhat at a warehouse without the program.
- **R5:** in Bateman & Ludwig 2004, people near a goal improved most and some far from it never reached it. Bucklin & Dickinson 2001 may bear on this rule but was dropped.
- **Lead:** Bucklin et al. 2022, "Pay-for-performance: Behavior-based recommendations from research and practice", [10.1080/01608061.2022.2047868](https://doi.org/10.1080/01608061.2022.2047868), looks like the most relevant recent OBM review. OpenAlex's copy of its abstract gives no findings, and no free full text was found.

### Why seven were dropped
Taylor & Francis and Wiley refuse automated readers. For five of the seven only OpenAlex's copy of the abstract could be read, which isn't the source. The other two, Felix & Riggs 1983 and Abernathy's twelve-organization study, had no readable text at all. To bring one back, a person opens its page in a browser and compares the abstract with its row in `evidence.md`. Griffin 2019 is the one most worth it.

### Free copies that weren't read
OpenAlex lists a free copy of Larkin 2014 at SSRN, of Christ 2016 at Brigham Young University and of Abernathy 2002 at the publisher. None could be opened without passing a check against automated readers, so those rows rest on the abstract. A person can open them in a browser.

### Checking the sources again
These open from the command line: PubMed (Shaw, Kim, Sturman, Barnett), `api.crossref.org/works/<doi>` (Sandvik, Garbers, Dulebohn, Sweins, Day, Lee, Kuhn, Ittner) and the free papers linked in `evidence.md`. APA PsycNet (Greenberg, Schaubroeck, Jenkins, Abernathy 2002), EconPapers (Larkin) and Brigham Young University's library (Christ) were read in a browser.

## P0-T1: Numbers that match a hand calculation (2026-12-26)

**Answer:** hold everything as whole numbers, round in exactly three places, and show those same figures. A million seeded random payouts then match both the exact one and the one worked out from the screen.

**How each number is held** (`src/logic/weights.ts`, `src/logic/rounding.ts`)

| Number | Held as | Example | Shown as |
|---|---|---|---|
| Weight | whole tenths of a percent; a set totals 1000 | 27.5% is `275` | `units / WEIGHT_UNITS`, up to 1 decimal |
| Score, total | whole ten-thousandths of a point | 16.6667 is `166667` | `units / SCORE_UNITS`, up to 4 decimals |
| Money | whole cents | $280.00 is `28000` | dollars and cents |
| Result, baseline, goal, cap, minimum, plan cap | the plain number the person typed | `4.1` | as typed |

Dividing by the unit and printing the result gives the exact figure, with no trailing zeros (120, 16.6667, 27.5).

**The three rounding steps.** Halves round up, as on paper (away from zero for a raw score below baseline).
1. `rawScore(result, baseline, goal)`: to 4 decimals, before the floor of 0 and the cap. One formula covers both directions. The caller applies the limits; `toScoreUnits(120)` turns a typed cap or minimum into units.
2. `totalScore(scores, weights)`: to 4 decimals.
3. `payoutCents(bonusOpportunityCents, score)`: to the cent. The caller applies the minimum and the plan cap first.

"Exact" means these three steps in exact arithmetic, which is the kickoff rule. Never rounding the score or total would give another cent in 18% of cases. Rounding the scores but not the total would pay $0 instead of $250 for 120 tickets, 60%, 4.2.

**The minimum is safe:** if a person's total is exactly the minimum before rounding, it is never below it after. Each score is off by less than 0.00005 downwards, so the weighted total is too, and it rounds back.

**What was compared,** on 1,000,000 random payouts (2 to 5 measures, up to 2 decimals, bonuses up to $20,000):

| Way of working | Wrong payouts |
|---|---|
| Whole units, exact scores (chosen) | 0 |
| Whole units, but scores from floating point | 141 |
| Floating point, rounded at each step | 887 |
| Floating point, rounded only at the end | 176,401 |

The errors that remain with whole units come from ties: 0.3 ÷ 12.8 is exactly 2.34375%, and floating point gives 2.3437. So `rounding.ts` reads each typed number as the decimal it prints as and uses BigInt inside. Callers only see ordinary numbers. A score takes about a microsecond, and a slider move under 10.

**What the working shows** (for P0-T4 and P1-T4)
- **Scores and totals to 4 decimals, weights to 1.** Fewer don't work: from scores shown to 2 decimals, 87% of random payouts come out different, and to 3 decimals 51%.
- **It must say the total is rounded to 4 decimals.** Someone who skips that step gets another cent in 16% of cases.
- **No rounded points per measure.** Rounding each to 4 decimals and adding them gives another payout in 15% of cases. Show `16.6667 × 30%`, or the points in full (up to 7 decimals).
- **No total to one decimal beside a payout.** On the sample, after whole-point slider moves, it gives a different payout 51% of the time, or 81% without the minimum. The specification's one-decimal totals only suit a place with no payout next to them.

**Moving a weight:** `moveWeight(current, index, units)` returns the new `Weighting`. Keep that whole object in the screen's state, not only its `weights`.
- **Start and Reset:** `{ weights: [400, 300, 300] }`, in measure order and totalling 1000. Apply saves `weights`, then starts a new `{ weights }`.
- **Away and back:** the object remembers the weights from before each slider was touched and works from those. So returning a slider to where it was restores the start exactly, through 100, by keyboard steps, or with another slider moved and put back in between. Working from the current weights instead failed in 48% of trials.
- **Leftover tenths:** they are handed out one at a time, each to the weight furthest below its share, and a tie goes to the measure listed first. The more common method, sharing out only what is left after rounding down, made another weight rise while its share was falling in 179 of 300 random sets. This one never does. The cost is that a weight can be about 0.15 points off its exact share.
- **Edge cases:** if all the others are 0, they share the rest equally. If only some are 0, those stay 0. A single measure stays at 100. A value that isn't a whole number from 0 to 1000 throws.

**Why tenths:** whole percents can't split 59 between two equal measures, and rescaling moves a $500 payout by $0.60 on average (at most $4.91) from exact proportions. With tenths it is 5 cents (at most 44). Hundredths gain little and put figures like 19.67% on screen. This is not an error in the payout: the weight shown is the weight used.

**For later tasks**
- **Sliders:** `min=0 max=1000 step=1`, in weight units, with the percentage as the spoken value. [A range input must round a value that doesn't fit its step](https://html.spec.whatwg.org/multipage/input.html#range-state-(type=range)), so a step of a whole point would show 28 for a weight of 27.5. Larger keyboard steps need their own key handling.
- **`src/types.ts` (P0-T4):** proposed change to the draft in `docs/architecture.md`: `weight` becomes `weightTenths: number`, whole tenths totalling 1000, named like `bonusOpportunityCents`.
- **Validation (P1-T1, P2):** a typed weight has at most 1 decimal, and a cap or minimum at most 4. Three equal measures are 33.4, 33.3 and 33.3. A goal equal to its baseline throws here, so check it first.
- **Large bonuses:** 4 decimals make a payout move in steps of a millionth of the bonus, so $100,000 moves in steps of 10 cents. It still matches the screen.
- **Tests:** `check` runs 100,000 payouts in about a second. Run `PAYOUT_CASES=1000000` after changing the maths.

## P0-T4: The Compare page on screen and on paper (2026-12-26)

**Answers:** our own SVG does the job, a slider move is well inside 100 ms, and the page prints on one sheet of Letter and A4 in Chrome, Edge and Firefox. Firefox's printing can be automated.

**The chart needs no library** (`src/components/PayoutChart.tsx`, about 70 lines).
- Positions across are percentages and heights are pixels, so it fits any width with no script, and its text stays 13px on a phone. (A `viewBox` drawn for a laptop scales its text down with the chart.)
- One bar is light and the other dark, so the plans can be told apart without color. Bars are SVG shapes, so they print even with the browser's "background graphics" setting off.
- The scale is the most either plan can pay one person ($600 in the sample), so it stays still while a slider moves.
- Two limits are marked in the code for Phase 2: a name longer than about 14 letters runs into the bars on a phone, and the scale is cut in thirds, which is round for $600 but not for every amount.
- Would change the answer: hover details, zooming, or a second kind of chart.

**How long a slider move takes,** from the slider's event until the next frame is drawn, on the development PC (30 moves, ten people, all figures and the chart redrawn):

| Engine | Middle value | Slowest | The work alone, average of 100 |
|---|---|---|---|
| Chromium | 17 ms | 18 ms | 0.6 ms |
| Firefox | 4 ms | 6 ms | 0.8 ms |
| WebKit | 29 ms | 48 ms | 1.1 ms |

Most of the time is waiting for the next frame. `e2e/compare.spec.ts` prints the first two figures on every run and fails above 500 ms.

**Printing,** with 12 mm margins set in the page's own print styles:

| Browser | Letter | A4 | How it was checked |
|---|---|---|---|
| Playwright's Chromium 161 | 1 page | 1 page | `e2e/print.spec.ts` |
| Edge 159, the installed one | 1 page | 1 page | `e2e/print.spec.ts`, project `edge` |
| Playwright's Firefox 162 | 1 page | 1 page | `e2e/print.spec.ts` |
| Chrome 159 and Firefox 153, the installed ones | 1 page | 1 page | once, by script |

- In Chrome, Letter has about 80px of height to spare and A4 about 150px. Verdana and Courier New still fit on Letter, and at 375px wide on screen. If a later change uses that room up, the test fails.
- **Firefox:** Playwright can't print from it, but Firefox takes print commands over WebDriver BiDi, its standard remote control. Playwright starts it with `--remote-debugging-port` and opens the page, then the test sends `browsingContext.print`. No new package. In Playwright's Firefox, BiDi hung when no page was open yet, and when asked to open one itself. The installed Firefox 153, started without Playwright, connected and printed from its own first tab.
- **WebKit has no automated way to print here,** so the test is skipped there with that reason. Printing from Safari is unchecked.
- These runs make a PDF directly. The browsers' print dialogs, with a person's own margins or scale, weren't tried.

**For later tasks**
- Playwright's `Desktop Edge` device is Chromium with Edge's name. The real Edge needs `channel: 'msedge'`. A PC without Edge fails the `edge` project.
- `compare(scenario, weights)` in `src/logic/compare.ts` returns everything the screen shows. P1-T1 adds Incomplete people (a missing result throws today) and the "actual payouts" plan, which `src/types.ts` leaves out until then. P1-T2 adds the other comparison figures.
- `src/types.ts` holds a weight as `weightTenths`, as P0-T1 proposed.
- Totals show up to 4 decimals (88, 81.6667), because P0-T1 found that a total to one decimal beside a payout often gives a different payout.
- Losses use a true minus sign (−$32.50), as the kickoff table does. Tests must look for that character, not a hyphen.
- `slider.fill('500')` moves a slider in Playwright, in tenths of a percent.

## P0-T5: The live address and the data rule (2026-12-26)

**The page is live at <https://y4dd.github.io/scorecard-builder/>,** released once from commit `651d4e6e3e0b6c9d8b43a1b0f10dccc4d9fff0a3`. It loads from the sub-path with no missing files.

**The policy holds.** Against the built page, a planted fetch, beacon, image request and form post are all stopped in Chromium, Firefox, WebKit and real Safari, and a file export still works in all four.

### The release
- [The release run](https://github.com/Y4dd/scorecard-builder/actions/runs/51930954214) took about a minute: the gate, the build with its check in real Safari, and the deploy all passed the first time.
- **Checked on the live address:** `e2e/requests.spec.ts` passed in three engines, and the three files served are byte for byte the build of that commit.
- **Pages settings:** the source is GitHub Actions, HTTPS is enforced, and the `github-pages` environment allows deploys only from `main`. GitHub set the last two itself. Turning Pages on published nothing.
- **No icon yet.** `index.html` names none, so a browser may ask for `https://y4dd.github.io/favicon.ico`, which is a 404. The request carries nothing from the scenario, and Playwright doesn't show icon requests to a test. An icon can come with the theme (P0-T7). It must be a file, because the policy blocks `data:` images.
- GitHub lets browsers keep the page for 10 minutes, so a new release can take that long to show.

### The build
- `vite.config.ts` sets the sub-path, `/scorecard-builder/`, and adds the policy to the built page only. Development, tests, the Safari check and the release all read it, so every browser test runs under the same path as the live page.
- The policy names `form-action` and `base-uri`, because neither falls back to `default-src 'none'` (MDN: [form-action](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/form-action), [base-uri](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/base-uri)). Without `form-action`, the planted form post got out in all three engines.
- Small images and fonts are no longer inlined (`assetsInlineLimit: 0`), because the policy blocks the `data:` addresses Vite would use.
- `vite preview` now answers a missing file with a 404. By default it answers with the home page, which would have hidden one.

### The tests, in three engines on every push
- `e2e/policy.spec.ts` plants the four requests and fails if one gets out. The same requests against the same page without its policy all arrive, which proves the test can fail. It also exports a file.
- `e2e/requests.spec.ts` moves every slider, switches to print, and fails on a missing file, a browser error, or a request outside `/scorecard-builder/`. Checking the whole path matters, because the account's other Pages sites share the origin.
- **Tried with planted faults,** each caught in all three engines: `connect-src` or `img-src` opened, `form-action` left out, an image outside the sub-path, and a script from another origin.

### Real Safari
Tried on three `macos-15` machines with Safari 27.2 ([run](https://github.com/Y4dd/scorecard-builder/actions/runs/51929877766)), against the build the release makes. With the policy none of the four requests got out, without it all four did, and an exported file arrived with its contents. This was a one-off script on a temporary branch. The release itself only checks that Safari opens and draws the page, because the policy is tested in three engines on every push.

### What the policy doesn't stop
- A link or a page change made by a script. `requests.spec.ts` sees one only if it happens while the test runs.
- An image request to the site's own address, which could carry data in its URL to GitHub's servers. Nothing in the app does this.

### For later tasks
- **Checking the live address** after a release, in PowerShell: `$env:LIVE_URL='https://y4dd.github.io/scorecard-builder/'; npx playwright test e2e/requests.spec.ts`. Run only that file: the others are for the local build.
- In a spec that must also run on the live address, open the page with `page.goto('./')`. `page.goto('/')` works only locally, where Vite redirects it.
- Playwright's `bypassCSP` left a fetch and a beacon blocked in WebKit, and Chromium kept a page changed by `page.route` away from local servers. So the test serves the page without its policy itself.

## P0-T6: The simulated input (2026-12-26)

Helpers are in `e2e/helpers.ts`, fixtures in `e2e/fixtures.ts`.

### What there is, and what it was tried on

| Helper | What it does | Tested by | First used on a real feature |
|---|---|---|---|
| `readPayouts(page)` | The payout table as shown: a list of cells per person, then the total cost | `compare.spec.ts` | today |
| `moveSlider(page, 'Tickets closed', 27.5)` | Sets a slider to a percentage | `compare.spec.ts` | today |
| `accessibilityProblems(page)` | Runs the accessibility engine on the page as it is now | `accessibility.spec.ts` | today, then P0-T7 |
| `buildScenario(people, changes)` | A scenario from short rows, `['Ada Moss', 100, null, 4.7]`; null leaves a result out | `fixtures.spec.ts`, through `compare()` | P2-T1 |
| `goodCsv`, `badCsvs` | The sample team as a file with `actual_payout`, and one file per rejection rule with the row and column the message must name | `fixtures.spec.ts` | P2-T5 |
| `placeScenario(page, baseURL, key, scenario)` | Puts a scenario in storage before the page opens | `fixtures.spec.ts`, on the browser's storage only: **the app doesn't read it yet** | P2-T1 |
| `typeInCell(page, label, text)` | Types over a cell and leaves it with Tab | **no test**: the page has no cells | P2-T3 or P2-T4, whichever is built first |
| `pickFile(control, name, text)` | Clicks a control and picks a file | **no test**: the page has no file control | P2-T2, then P2-T5 |

The two without a test worked once in all three engines on controls planted by a throwaway script: a number box with a label, and a button that opens a hidden file input.

**What they expect of later screens**
- `typeInCell` finds a cell by the name a screen reader gives it, so each cell needs its own label, such as "Tom Walsh, Tickets closed".
- `placeScenario` writes the scenario as plain JSON. P2-T1 chooses the key and the stored form, and should then change the helper to match.
- `placeScenario` replaces everything stored, once. An init script would put the fixture back on every load, so a test that saves, reloads and looks again would pass or fail for the wrong reason.
- Start every test with `page.goto('./')`, not `'/'`, because the site sits on a sub-path.
- `moveSlider` sets the value in one step. Dragging, arrow keys and touch are P1-T5's to test.
- `buildScenario` can't make an "actual payouts" plan until P1-T1 adds that type.
- A scenario with a missing result can be built, but `compare()` still throws on it, also until P1-T1.

### The accessibility helper
**How to call it** (P0-T7: once per candidate and width):

```ts
await page.setViewportSize({ width: 375, height: 812 }) // and 1280 wide
await page.goto('./')
expect(await accessibilityProblems(page)).toEqual([])
```

It takes about 0.1 to 0.2 seconds, checks what is on the page at that moment (so open a panel first to check it) and sends no request. Today's page has no problems at either width.

- **It works under the page's own policy.** A script tag is blocked in all three engines, so the engine goes in through Playwright's `evaluate`, which the policy doesn't stop. The policy is unchanged.
- **Theme colors must be hex, `rgb()` or `hsl()`.** The engine can't read `oklch()` or `color-mix()`: it skips such text without a word, and takes such a background for white, so near-invisible text passes. The helper therefore reports each of those colors as "contrast not checked", except inside a gradient, where it still passes silently.
- **What counts as a problem:** the engine's failures against WCAG 2.2 A and AA, plus contrast it only doubts, such as pale text on a gradient or text with a shadow. Its other "potential" and "manual" results are left out: they are reminders to look, and today's page always gets two. So are its recommendations, one of which calls the policy's own meta tag deprecated.

**What it doesn't see,** from planted faults. The first three were tried in all three engines, the rest in Chromium:

| Fault | Result |
|---|---|
| Pale text whose own element is `overflow: hidden`, `position: relative` or `fixed`, or `absolute` with its left or top at 0 | **not reported.** The same text in a child element is |
| Dark text on a black image | passes: it ignores the image |
| Pale text inside an SVG | **not reported, so the chart's names and amounts get no contrast check** |
| Pale placeholder text, a pale border on a control | contrast not reported |
| No focus outline | only "potential", so the helper leaves it out |
| Heading levels skipped, a positive `tabindex` | not reported |

It did report: missing labels on an input, slider, select, file input and button, pale and half-transparent text, missing image and chart names, invalid ARIA, a table without headers, and tiny targets.

**For P0-T7:** its acceptance says the engine covers contrast, and for the chart it doesn't. The simplest cover is to give the chart's text `fill: currentColor`, so it is always the page's text color on the page's background, a pair the engine checks as long as both are colors it can read. Bars, slider and focus outline need their contrast worked out separately.

## P0-T7: The theme round (2026-12-26)

**Four themes are ready to compare, and Form is recommended.** `DESIGN.md` is written from it. The user picks with `docs/manual-tests/P0-T7.md`.

| Theme | Font (all OFL-1.1, read from each LICENSE file) | Plan A and Plan B bars | Contrast on the page, A and B | Between the bars |
|---|---|---|---|---|
| Form | Public Sans | outlined and filled, one navy | 12.5 and 12.5 | by shape; fills 12.5 |
| Timetable | Archivo, narrowed to 84% | gold and plum | 4.0 and 13.9 | 3.5 |
| Yearbook | Source Serif 4 | lilac and petrol | 3.2 and 11.3 | 3.5 |
| Plain | Inter | gray and blue | 3.2 and 10.4 | 3.2 |

The minimum is 3:1 for each (WCAG 1.4.11). Requiring 3:1 *between* the bars as well is this project's own rule, so they stay apart in grayscale. It forces one bar to be dark, which a common chart-palette check (a lightness band for all series) would reject.

### How it works
- `src/styles.css` holds layout and parts, and reads variables that each file in `src/themes/` sets. The menu sets `data-theme` on the page. The choice isn't saved, so a reload brings back the default.
- **The policy is unchanged.** The slider's filled part needs a value from code. Preact sets it as a custom property through the style object, which the policy allows in all three engines. A `style` attribute in the HTML would be blocked.
- The slider's track is painted on the input itself, so only the handle needs a rule per browser engine. In Firefox the handle needs its own `box-sizing`, or its border makes it bigger.
- A browser downloads only the fonts of the theme in use.

### What is tested, for every theme
- The accessibility engine at 1280 and 375 pixels wide.
- `e2e/themes.spec.ts`, for what the engine can't see: contrast of the bars, the squares on striped rows, the slider and the focus outline; that all chart text is the page's own text color; and that nothing runs off the side at 360 pixels.
- One printed page, Letter and A4, in Chromium, Edge and Firefox, with the longest figures.
- The slider timing test. The middle value is 17 ms in Chromium, 4 to 7 ms in Firefox and 31 to 44 ms in WebKit, much as in P0-T4.
- That each theme's font loads from the site itself.

### When the user has picked
1. If it isn't Form, change the winner's selector to `:root` and rewrite `DESIGN.md` from it.
2. Delete the other files in `src/themes/` and their imports in `src/main.tsx`, their font packages, `src/components/ThemeMenu.tsx` and `src/copy/theme.ts`.
3. In `e2e/helpers.ts` delete `themes` and `chooseTheme`, and the loops that use them in five specs. In `requests.spec.ts` the expected number of fonts becomes 1.
4. Update the font row in `docs/architecture.md`.

**The menu is part of the page,** so a release before the pick would publish it.

### Not checked
- Windows high-contrast mode on a real PC. In Chromium's emulation, dark and light, the page uses the browser's own slider and draws one outlined and one filled bar in the mode's colors. No test covers it.
- The look in real Safari and in the browsers' own print dialogs.

## Design audit (2026-12-26)

One Impeccable audit of the Compare page in the Form theme closed the phase. It scored 17 of 20: accessibility 3, performance 4, theming 4, small screens 3, consistency with `DESIGN.md` 3 (each out of 4).

**Checked,** in Playwright's Chromium: eight window sizes from 320 to 1440 pixels wide, text at 200%, wide text spacing, sliders by keyboard and mouse, a weight at 100%, the page without JavaScript, and a Letter printout. The skill's detector ran on the source. It reported only font sizes missing from `DESIGN.md`'s list (13px and 12px, which its text explains, and the print sizes).

**Three fixes,** chosen for someone opening the page for the first time:
1. **The page now says what each plan pays.** It compared "Plan A" with "Plan B" and described neither. The chart's key is now a sentence per plan, written from the scenario, and it prints too. The Weights hint says what a weight does.
2. **On a phone, results come before the sliders.** The chart used to start near the bottom edge of the screen. The order in the code changed, so on paper the weights now sit between the chart and the table. The laptop layout is the same.
3. **The chart labels what it left blank.** Two people with $0 under both plans had an empty row, which looked like missing data. A payout of nothing now reads "$0", and the figures on the right have the heading "Difference".

The key pushes the chart down, so its rows went from 30 to 28 pixels to make room. It now ends 24 pixels lower on a laptop (at 665). All ten people still fit in a window of 1366 by 650, about what Chrome leaves on a small laptop, and a test holds that. The dollar scale below them needs 15 pixels more.

**Eleven findings went to [`../backlog.md`](../backlog.md).** Six belong to tasks in Phases 1 and 3, one must be done before the first release, and two hold a question for the user.

**For later tasks:** `planRule` in `src/copy/compare.ts` words only the sample's two plans. It needs words for a measure where lower is better, bonuses that differ between people, a scorecard without a minimum, and actual payouts. Until then it would describe the first three wrongly and say nothing for the last.

**Not checked:** a real phone, real Safari, a screen reader, or Windows high-contrast mode on a real PC.

## Decisions log (moved from `PLAN.md` when the phase closed)
- 2026-12-25: **Kickoff.** The changes to the specification, the reassigned sample, the research and the license exceptions are in [`docs/decisions/kickoff.md`](kickoff.md), which overrides the specification.
- 2026-12-25: **Behavior science is a requirement.** The app follows [`docs/evidence.md`](../evidence.md) and states only findings marked "checked" there.
- 2026-12-25: **Stack.** TypeScript, Vite 7, Preact, our own SVG chart; `node --test`, Playwright, Biome. All permissive; the one exception is Playwright's Firefox and WebKit test browsers, which never ship.
- 2026-12-25: **Releases are gated.** Sessions push to `main` without asking; the live demo changes only on the user's yes.
- 2026-12-26: **Plan approved,** with the public repository `Y4dd/scorecard-builder`.
- 2026-12-26: **The public name is Y4dd,** in the MIT license and everywhere else in the repository.
- 2026-12-26: **P0-T5 may publish one test page** to GitHub Pages, with invented people only. Every later release still needs its own yes.
- 2026-12-26: **`check` is real** (P0-T2): type check, Biome (warnings fail), unit and script tests. Run `npm ci` after picking it up.
- 2026-12-26: **The scoring model is "adapted from the objective matrix", not "the standard OBM method"** (P0-T8). By the one source that gives its scale, the matrix scores current performance 3 out of 10; this app scores the baseline 0. P1-T6 and P2-T3 must say that a result at the baseline earns nothing on that measure.
- 2026-12-26: **Evidence wording limits** (P0-T8). The app may say results tend to bunch at a line, not that thresholds are bad or cause cheating. The checklist now asks "Could this measure get feedback instead of pay?" There is still no claim on feedback frequency: no checked study supports one. This replaces the reason in `docs/decisions/kickoff.md`, "the studies disagree".
- 2026-12-26: **Number model** (P0-T1): weights are whole tenths of a percent, scores and totals whole ten-thousandths of a point, money whole cents; halves round up. In the draft types, `weight` becomes `weightTenths`.
- 2026-12-26: **No total rounded to one decimal beside a payout** (P0-T1). Show up to 4 decimals there, because one decimal gives a different payout about half the time after a slider move. This replaces the specification's one-decimal totals wherever a payout is next to them.
- 2026-12-26: **Releases take a full commit SHA from `main`** and refuse it unless CI passed on it. Only the last commit of each push gets a CI run, so only those can be released (P0-T3).
- 2026-12-26: **Every release opens its build in real Safari** on GitHub's `macos-15` machines; `macos-26` doesn't draw pages. If Safari starts too slowly, nothing is published: re-run the failed job (P0-T3).
- 2026-12-26: **Real Safari can't be automated for** the printout, reading an imported file, the seven-day deletion or iPhone. Phases 2 and 3 need another way to check those (P0-T3).
- 2026-12-26: **No chart library, and one-page printing is tested** (P0-T4). Our own SVG is enough. Letter and A4 print on one page in Chromium, Edge and Firefox, checked by e2e on every CI run, so a PC running e2e needs Edge installed. Printing from Safari can't be automated and is unchecked.
- 2026-12-26: **The approved test page is live** at https://y4dd.github.io/scorecard-builder/, released once from `651d4e6`. That approval is now used; the next release needs its own yes (P0-T5).
- 2026-12-26: **The built page can load only its own files:** no `data:` images or fonts, and nothing from another site. `vite.config.ts` holds the policy, and tests in three engines fail if a planted request gets out (P0-T5).
- 2026-12-26: **Theme colors must be hex, rgb() or hsl()** (P0-T6). The accessibility engine can't read oklch() or color-mix(), so contrast in those colors goes unchecked. It also skips text inside an SVG, so P0-T7 must cover the chart's contrast another way: `fill: currentColor` for its text, and worked-out ratios for bars, sliders and the focus outline.
