# Phase 0: De-risk

**Status:** see `PLAN.md`. **Depends on:** nothing. **Read first:** `CLAUDE.md`, [`../architecture.md`](../architecture.md), [`../decisions/kickoff.md`](../decisions/kickoff.md)

## Goal
Settle the facts the whole plan rests on, then set up everything later tasks need: checks, a gated release, simulated input, checked evidence and one look for every screen.

## In scope
Four questions to settle (numbers, the Compare page, real Safari, the live address with the data rule), the evidence check, the stack, CI, the release workflow, the simulated input and the theme. Findings go in `docs/decisions/phase-0.md`, one section per task. A finding that breaks a later phase changes the plan before that phase starts.

## Out of scope
Features. The Compare page here is the thinnest slice that proves the stack: no reasons, explanations, saving or data entry.

---

## Tasks

**Order:** T1, T2 and T8 build at once. Then T3 and T4. Then T5 and T6. Then T7, which shares `index.html` with T5. Check budget: 15 of 45 minutes (T7).

### P0-T1: Spike: numbers that match a hand calculation [done 2026-12-26]
**Depends on:** none. **Model:** Opus.

The question: how must weights, scores and money be held so that every payout matches a hand calculation from the figures on screen, to the cent? Compare whole-number weight units with exact BigInt arithmetic over at least a million random cases. Decide the weight precision, how leftover units are shared after rescaling, how ties and half cents round, and what happens when one weight goes to 100 and back, or all the others are 0. Moving a slider away and back must return the starting weights. Decide too how many decimals the working shows for scores and totals: with 16.67 on screen, the first sample row works out by hand to $280.005, not $280.00. Keep what wins as `src/logic/weights.ts` and `src/logic/rounding.ts`.

**Acceptance.** Automated: a seeded random test finds no payout that differs from the exact one, or from one recomputed from the figures as they will be shown; the 130 tickets, 62%, 4.1 row gives $280.00 both ways; the 120 tickets, 60%, 4.2 rating case totals exactly 50; rescaled weights always total 100 and are never negative or NaN. Manual (the user): none.

**Built:** weights are whole tenths of a percent, scores and totals whole ten-thousandths of a point, money whole cents. Scores are worked out exactly from the typed decimals, because floating point misses some ties; halves round up. The working shows scores and totals to 4 decimals and weights to 1. A moved slider rescales from the weights before it was touched, so away and back restores them, and leftover tenths go one at a time to the weight furthest below its share, so no other weight rises while the rest fall. `check` runs 100,000 random payouts; the full million passed and is one setting away. Details are in `docs/decisions/phase-0.md`.

### P0-T2: Stack and the real check [done 2026-12-26]
**Depends on:** none. **Model:** Sonnet.

Set up the pinned stack from `docs/architecture.md`, `dev`, `build` and `e2e` scripts, a `.gitignore` (include `local/`, `dist/` and test output), and the LICENSE file (MIT, copyright Y4dd). Replace the placeholder `check` with typecheck, lint, format check, unit tests and `test:scripts`. The unit tests cover `src/**/*.test.ts`. Pin the Node version for `mise`.

**Acceptance.** Automated: `npm ci` on a clean clone sets the hooks path; `check` passes, and fails on a planted type error, lint error, format error and failing test; `build` writes `dist/`; one e2e test opens the built page in three engines; no installed package falls outside the license rule. Manual (the user): none.

**Built:** versions as `docs/architecture.md` pins them; Node is pinned in `mise.toml`. No `vite.config.ts`, because Vite reads the Preact JSX settings from `tsconfig.json`. Biome follows the style the scripts already had, and warnings fail it. The license rule is a script test, so `check` enforces it. Each worktree gets its own e2e port. Details are in `docs/decisions/phase-0.md`.

### P0-T3: CI, the gated release and real Safari [done 2026-12-26]
**Depends on:** P0-T2. **Model:** Opus.

A workflow that runs `check` and `e2e` in three engines on every push to `main`. A separate release workflow, started only by hand, that builds a commit whose CI passed and publishes it to GitHub Pages. No push may publish. Pin third-party actions to a commit. Then the spike: can a macOS CI runner drive real Safari through SafariDriver on the P0-T2 smoke page, and is it steady enough to run on every release?

**Acceptance.** Automated: CI passes on `main`; the release workflow has no trigger other than a manual start, and refuses a commit without a passing CI run. The Safari finding is recorded with the time it takes and what it can't cover. Publishing itself is proved in P0-T5. Manual (the user): none.

**Built:** real Safari works on GitHub's `macos-15` machines but not on `macos-26`, which never draws the page, so the release builds on `macos-15` and opens that build in Safari before publishing it. Safari runs per release, not per push, so a bad update to GitHub's Mac image can't turn every push red. The release takes a commit SHA instead of the newest commit, so it publishes the one the user approved. CI also runs on docs-only pushes, because the release needs a passed run for its exact commit. The gate is a script of its own, so it was tried without starting the release. `e2e/safari.mts` sends WebDriver requests itself, which saves a dependency. Details, and what Safari can't cover, are in `docs/decisions/phase-0.md`.

### P0-T4: Spike: the Compare page on screen and on paper [done 2026-12-26]
**Depends on:** P0-T1, P0-T2. **Model:** Opus.

The thinnest real slice: `src/types.ts`, `src/data/sampleScenario.ts` with the table in `docs/decisions/kickoff.md`, and a plain Compare page with ten people, an SVG chart sorted by difference, totals, a slider per weight and the "models, doesn't decide" notice, since P0-T5 publishes it. Its score and payout code goes in `src/logic/` and covers only the sample's two plans; P1-T1 extends it. The questions: does our own SVG do the job, or is a chart library needed? How long does a slider move take to update every payout? Does it print on one page, on Letter and A4, in Chrome, Edge and Firefox? Playwright makes PDFs only in Chromium, so find how Firefox can be automated, or record that it can't.

**Acceptance.** Automated: the page shows the ten payouts and both totals from the kickoff table; the PDF page count is 1 on Letter and A4 in Chromium and Edge; the time a slider move takes is measured and recorded (target 100 ms on this PC), and the test allows a loose 500 ms so CI doesn't flake; the same page works at phone width. Manual (the user): none.

**Built:** our own SVG is enough, so no chart library: its positions are percentages, which keeps the text readable on a phone. A slider move redraws everything in 4 to 29 ms, mostly waiting for the next frame. The page prints on one sheet of Letter and A4 in Chromium, Edge and Firefox, and a test checks all three; Firefox prints over WebDriver BiDi, with no new package. WebKit can't be automated for printing, so Safari's is unchecked. Totals show up to 4 decimals, so the total shown is the total used. `src/types.ts` leaves out the "actual payouts" plan until P1-T1 writes its payout code. Reset, explanations and gain and loss counts are left to Phase 1. Details are in `docs/decisions/phase-0.md`.

### P0-T5: Spike: the live address and the data rule [done 2026-12-26]
**Depends on:** P0-T3, P0-T4. **Model:** Opus.

Publish the P0-T4 page to its Pages sub-path (the user approved this one page on 2026-12-26, see `PLAN.md`). Then settle two questions. Does it load from the sub-path with no missing files? Does the policy in `docs/architecture.md` block a planted fetch, beacon, image request and form post in all three engines, and in real Safari if P0-T3 showed that works, while file export still works?

**Acceptance.** Automated: an e2e test plants each kind of request and fails if one gets out; another fails on any request to a different origin; both run in three engines against the build. Manual (the user): none.

**Built:** the page is live at <https://y4dd.github.io/scorecard-builder/>, released once from commit `651d4e6`, and loads with no missing files. The policy stops all four planted requests in three engines and real Safari, and file export still works. The sub-path and the policy sit in one new `vite.config.ts`, so the tests, the Safari check and the release share them. The planted requests are also sent from the same page without its policy, which proves the test can fail. The live address is checked with `e2e/requests.spec.ts` and `LIVE_URL`. Details are in `docs/decisions/phase-0.md`.

### P0-T6: The simulated input [done 2026-12-26]
**Depends on:** P0-T4. **Model:** Opus.

What `docs/architecture.md` describes under "The simulated input": a fixture scenario builder, CSV fixtures (one good, one for each rejection rule in the specification), and Playwright helpers that place a scenario before the page opens, move a slider, type in a cell, pick a file and read every payout. Add one helper that runs the accessibility engine on the current page.

**Acceptance.** Automated: a test uses each helper that the P0-T4 page can already support; the CSV fixtures match the specification's format plus the `actual_payout` column; the accessibility helper reports a planted unlabelled control. Manual (the user): none.

**Built:** helpers in `e2e/helpers.ts` and fixtures in `e2e/fixtures.ts`. The CSV files are text in code, each bad one made from the good one by a single edit, so a test can check that it differs from the good one only there. A scenario is placed once rather than on every load, so a later save-and-reload test means something. The accessibility engine goes in through Playwright's `evaluate`, because the page's policy blocks a script tag. Typing in a cell and picking a file have no test yet, since the page has neither. The engine misses contrast in several places, the chart's text among them, which P0-T7 must cover another way; the helper reports any color the engine can't read. Details are in `docs/decisions/phase-0.md`.

### P0-T7: The theme round [built 2026-12-26, manual check pending]
**Depends on:** P0-T4, P0-T5. **Model:** Opus.

With the `impeccable` skill, build 3 or 4 theme candidates on the P0-T4 page, selectable in the app. Each covers type, color, spacing, the table, the chart and the slider. Gains and losses must be distinguishable without color and must not read as good and bad, such as green and red. Write `DESIGN.md` from the candidate you recommend, so later tasks don't wait. The user's pick then updates it, and the others are removed.

**Acceptance.** Automated: every candidate passes the accessibility engine, including contrast, at desktop and phone width. Manual (the user): taste, pick one theme in one sitting, 15 minutes.

**Built:** four themes, switched from a menu in the page's header: Form (recommended, the default), Timetable, Yearbook and Plain. Each is one file of CSS variables in `src/themes/`, so removing a theme is a small change. No theme gives gains or losses a color of their own: a small square beside each difference repeats the bar of the plan that pays that person more, a line separates those who gain, stay the same and lose, and the sign stays. Form is recommended because its two bars differ by shape, outlined and filled, and because white can mean "you can change this" on later data-entry screens. On a laptop the sliders now sit beside the chart and stay in view. Every theme passes the accessibility engine at both widths, a separate contrast test for what the engine can't see, one-page printing and the timing test. `PRODUCT.md` was added because the `impeccable` skill won't start without it. Details are in `docs/decisions/phase-0.md`.

### P0-T8: Check the evidence [done 2026-12-26]
**Depends on:** none. **Model:** Opus.

For every entry in `docs/evidence.md`, read the abstract at the source, and the full paper where it is free. Correct the wording, dates and strength, then mark it "checked" or "dropped". Look for a stronger or newer source where an entry is weak, and settle the scoring model's origins and the item listed as unverified. The five design rules rest on wider psychology, management and economics studies, so search the OBM literature for support or disagreement on each, and use the user's course readings if they have shared any. Quote nothing at length. If a rule loses its support, say what that changes in the design.

**Acceptance.** Automated: none. The reviewer opens at least five of the sources and compares them with the entries. Manual (the user): none.

**Built:** `docs/evidence.md` now has one row per source with its own status, so P1-T6 can test against it: 29 checked (18 of them by abstract only) and 7 dropped. "Checked" means read at the publisher, a library, PubMed or the publisher's own Crossref record; a copy in a search index doesn't count. No rule lost its support; R5 is contested and its wording is limited to match. The scoring model is described as adapted from the objective matrix, because the matrix, as the one source with its scale describes it, scores current performance 3 out of 10 and this app scores the baseline 0. The checklist's feedback question changed to fit its source. Details are in `docs/decisions/phase-0.md`.

---

## Open questions
- None beyond those in `PLAN.md`.
