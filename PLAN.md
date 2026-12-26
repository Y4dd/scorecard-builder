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
| 0 | De-risk: exact numbers, the Compare page in print, the data rule and real Safari, the evidence; then the stack, checks, gated release, simulated input and theme | closed 2026-12-26; the theme pick (P0-T7) is still open |
| 1 | The sample comparison: who gains, who loses, why, and live sliders. First release and the managers' test (priorities 1 to 3) | 7 of 8 built; the first release (P1-T8) waits for the theme pick |
| 2 | Your own team: measures, people, CSV import, plans, saving and files (priority 4) | not started |
| 3 | The Scores screen, the one-page printout and the full release (priority 5) | not started |

Check budget: 45 minutes of manual checks per phase at most (15 minutes a day, 3 days a week).

---

## Decisions log
Decisions up to the end of Phase 0 are in [`docs/decisions/kickoff.md`](docs/decisions/kickoff.md) and at the end of [`docs/decisions/phase-0.md`](docs/decisions/phase-0.md). They are still in force.

- 2026-12-26: **Four themes wait for the user's pick; Form is the default** (P0-T7). `DESIGN.md` is written from it, so Phase 1 can start. Don't release before the pick: the menu and all four fonts would go live.
- 2026-12-26: **Gains and losses never get a color of their own** (P0-T7). A square repeats the bar of the plan that pays that person more, and the sign always stays.
- 2026-12-26: **The font is Public Sans, in place of Inter, if Form is picked** (P0-T7). `docs/architecture.md` has the new font row, plus `src/themes/` and `src/styles.css` in the code layout.
- 2026-12-26: **People keep their places while a slider moves,** and the list re-sorts when it is let go, so one person can be followed. The user judges it in P1-T5's taste check.
- 2026-12-26: **The volume warning sits below the sliders** (P1-T3), because it can come and go as they move, and nothing above a slider may change height.
- 2026-12-26: **The printed page is nearly full** with ten people and five marks (P1-T3). Anything Phase 3 adds to it must replace something or be made smaller.
- 2026-12-26: **A slider moved by hand lands on whole percents,** while the other weights keep tenths (P1-T5). Once a slider left on a tenth is moved, only Reset restores the start.
- 2026-12-26: **The address's hash picks the screen** (P1-T6): `#sources`, and anything else shows Compare. Compare stays mounted behind the others, so its sliders and opened people survive. Phase 2's screens follow this.

---

## Open questions
Every decision waiting on the user, one line each, deleted once answered: the question, the answer you recommend, and the tasks it blocks.

- **Which theme should the app use?** *Form, with darker lines behind the bars, because its two plans differ by shape and not only by color.* To compare all four: `docs/manual-tests/P0-T7.md`. Blocks: P1-T8, because the other themes and the menu come out before the first release.
- **May Phase 2 start with saving (P2-T1) before the managers' test?** *Yes: saving a team doesn't depend on what that test shows. The other Phase 2 tasks still wait for it, as the phase file says.* Blocks: P2-T1.
- **Where should the feedback link go?** *A short form you own, such as Google Forms, because most managers have no GitHub account. Until then, GitHub issues.* Blocks: P1-T8.
