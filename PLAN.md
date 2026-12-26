# Scorecard Builder: Plan

A manager whose team's bonus rests on one number sees who would gain, who would lose and what it costs under a weighted scorecard, using the team's own past results, before anyone's pay changes. A public demo with no server, under the MIT license.

> **This file holds the phases, the decisions that reach beyond one task, and open questions.** Phase details and each task's own decisions live in `docs/phases/`; `npm run status` prints each phase's open tasks and the manual checks waiting. Phases are open to discussion: to change one, propose it to the user, then update the phase file and log the decision here. Keep this file under about 12 KB; older decisions move to `docs/decisions/phase-N.md` at each phase's end.

---

## The user
Someone who runs a team, knows spreadsheets and is new to scorecards. HR leads and consultants are secondary users of the same screens. A first visit is 2 to 5 minutes: open the sample, move a slider, see pay change. After a month, success is a public demo that people try. The app tracks nothing, so that is judged by the managers' test in Phase 1 and by what comes in through the feedback link.

### Priorities (ranked by the user)
1. The demo shows who gains and loses on opening.
2. Exact numbers, with the working shown.
3. Live weight sliders.
4. Enter or import your own team.
5. A one-page printout.

### Environment
- One Windows 11 PC for development and hand checks (verified). No Mac, iPhone or Android device.
- Current Chrome, Edge, Firefox and Safari. Real Safari runs in every release on GitHub's `macos-15` machines (P0-T3).
- Desktop first; the comparison and sliders also work on a phone, tested by emulation.
- Prints on one page, US Letter and A4, in Chromium, Edge and Firefox (P0-T4). Safari is unchecked.
- GitHub Pages under `/scorecard-builder/` (checked in P0-T5). No way to set response headers on it was found.

---

## Phases

| Phase | Goal | Status |
|---|---|---|
| 0 | De-risk: exact numbers, the Compare page in print, the data rule and real Safari, the evidence; then the stack, checks, gated release, simulated input and theme | in progress |
| 1 | The sample comparison: who gains, who loses, why, and live sliders. First release and the managers' test (priorities 1 to 3) | not started |
| 2 | Your own team: measures, people, CSV import, plans, saving and files (priority 4) | not started |
| 3 | The Scores screen, the one-page printout and the full release (priority 5) | not started |

Check budget: 45 minutes of manual checks per phase at most (15 minutes a day, 3 days a week).

---

## Decisions log
- 2026-12-25: **Kickoff.** The changes to the specification, the reassigned sample, the research and the license exceptions are in [`docs/decisions/kickoff.md`](docs/decisions/kickoff.md), which overrides the specification.
- 2026-12-25: **Behavior science is a requirement.** The app follows [`docs/evidence.md`](docs/evidence.md) and states only findings marked "checked" there.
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

---

## Open questions
Every decision waiting on the user, one line each, deleted once answered: the question, the answer you recommend, and the tasks it blocks.

- **Where should the feedback link go?** *A short form you own, such as Google Forms, because most managers have no GitHub account. Until then, GitHub issues.* Blocks: P1-T8.
