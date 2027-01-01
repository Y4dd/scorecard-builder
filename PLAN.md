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
| 0 | De-risk: exact numbers, the Compare page in print, the data rule and real Safari, the evidence; then the stack, checks, gated release, simulated input and theme | closed 2026-12-26; Form is the theme unless the user picks another (P0-T7) |
| 1 | The sample comparison: who gains, who loses, why, and live sliders. First release and the managers' test (priorities 1 to 3) | built 2026-12-27; version 1 is live; the managers' test (P1-T8) waits |
| 2 | Your own team: measures, people, CSV import, plans, saving and files (priority 4) | closed 2026-12-26; taste checks wait |
| 3 | The Scores screen, the one-page printout and the full release (priority 5) | built 2026-12-26, released 2026-12-27; taste checks wait |

Check budget: 45 minutes of manual checks per phase at most (15 minutes a day, 3 days a week).

---

## Decisions log
Decisions up to the end of Phase 2 are in [`docs/decisions/kickoff.md`](docs/decisions/kickoff.md) and in [`phase-0.md`](docs/decisions/phase-0.md), [`phase-1.md`](docs/decisions/phase-1.md) and [`phase-2.md`](docs/decisions/phase-2.md) beside it, at the end of each. They are still in force.

- 2026-12-26: **The user set the goal "Finish the entire plan"**, without waiting for answers. So Phase 2 starts before the managers' test, and Form, the recommended theme, becomes the only one. The four candidates can still be opened at commit `d5456ba`, and the user can change the pick. Each release still needs its own yes.
- 2026-12-27: **Version 1 is live** at <https://y4dd.github.io/scorecard-builder/>, released from `280b058` with the user's yes, in one release with every screen. That yes is now used; the next release needs its own.
- 2026-12-27: **The live page is now `440c6d8`,** released with the user's yes ([run](https://github.com/Y4dd/scorecard-builder/actions/runs/52112813920)): "Not saved yet" stays in sight, a mistyped number is kept, and an import says what happens without actual payouts. That yes is used too.
- 2027-01-01: **The live page is now `c67efb9`,** released with the user's yes ([run](https://github.com/Y4dd/scorecard-builder/actions/runs/53204154760)): an import reads the app's own minus sign, a money field refuses `$1.500`, and "Still the sample's" keeps naming Plan A after another measure is chosen. That yes is used too.
- 2026-12-27: **A typed value counts once its field is left.** It is saved and shown in results then, no longer at each key, so half a number is never saved. This replaces "as soon as the whole scenario is valid" in Phase 2 and "each key saves the team" in P2-T2.
- 2026-12-27: **An own team's scorecard starts without a minimum score.** "Make this mine" leaves out the sample's 50, because in two of two walkthroughs it paid people $0 by a rule nobody had chosen. The sample keeps it.
- 2026-12-27: **Escape in a field puts back what was there** before the field was entered, as in a spreadsheet.
- 2026-12-27: **The question about a result more than 200 score points away** now covers both sides of the baseline and goal. It is still this tool's own convention.
- 2026-12-27: **"Still the sample's" goes by the team as it is typed in,** also while that can't be saved. The sheet's "Not the team's own yet" goes by the last saved version, because its figures do. On Scores, what is missing for a person starts with "Not up to date:" in that state.
- 2026-12-27: **The sample's bonus opportunity counts as the sample's** while everyone who came with it still has it and no compared plan pays that amount. Known limit: a team that really offers $500 sees the line too.
- 2026-12-26: **Figures that leave out the latest changes say so** (P3-T4), on Compare, Scores, the Summary and the printout, while something entered can't be saved. The three screens go on showing the last saved version.
- 2026-12-26: **"Make this mine" copies the sample without its period** (P3-T4), so nobody's results are labeled with the sample's quarter.
- 2026-12-26: **`docs/architecture.md` no longer copies the core types** (P3-T4). They are in `src/types.ts`.

---

## Open questions
Every decision waiting on the user, one line each, deleted once answered: the question, the answer you recommend, and the tasks it blocks.

- **Should the chart's grid lines be darker?** *Yes: white lines on pale blue are hard to follow down to the dollar amounts. It changes the theme, so it is yours to say.* Blocks: nothing.
- **May the Main Agent change how sessions watch CI, in the `task-session` and `main-agent` skills?** *Yes: one sentence in each, to ask GitHub once a minute instead of every 3 seconds and to read the run's result at the end. The shared request limit ran out, and a failed run was taken for a passed one. Auto mode blocked the edit.* Blocks: nothing.
- **Where should the feedback link go?** *A short form you own, such as Google Forms, because most managers have no GitHub account. Until then, GitHub issues.* Blocks: nothing.
- **Should the person who loses the most have their reason shown without a click?** *Yes: today three people have one, and the only one of them who loses has the smallest loss. It changes what the Compare table shows.* Blocks: nothing.
- **Should "Make this mine" keep the weights tried on the sample?** *Yes: somebody who moved the sliders first most likely wants them, and nothing brings them back. Today the copy starts from the sample's own weights.* Blocks: nothing.
