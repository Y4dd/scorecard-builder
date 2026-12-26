# Phase 3: The printout and full release

**Status:** see `PLAN.md`. **Depends on:** Phase 2 (own data, saved plans). **Read first:** `CLAUDE.md`, [`../architecture.md`](../architecture.md), [`../decisions/kickoff.md`](../decisions/kickoff.md)

## Goal
A manager takes a one-page comparison to a decision meeting, and version 1 is complete against the specification. This serves priority 5.

## Settled at the start (2026-12-26)
- **Scores and Summary only show things,** so they are there for the sample as well as for an own team.
- **Hidden names stay hidden everywhere** they are only shown: the switch belongs to the whole app, not to Compare. The Measures, People and Plans screens are for editing and keep the names.
- **There is one printout, the Summary.** Printing from Compare or Scores prints it too, so Compare's own print layout goes, and with it the limits it put on that screen.

## In scope
The Scores screen, the Summary printout, the README and a sweep of the specification's acceptance tests.

## Out of scope
Everything in the specification's "Later versions".

---

## Tasks

**Order:** T1 and T2 at once, then T3, then T4. Check budget: 12 of 45 minutes, plus the last look before the release.

### P3-T1: The Scores screen
**Depends on:** P2-T4, P2-T7. **Model:** Opus.

One row per person: the result and the score on each measure, and the weighted total. Any column sorts, both ways, by a button in its heading, and the order is said to screen readers. The headings show each measure's weight, baseline and goal, so a score can be checked at sight. A score of 0 below the baseline and a score held at the cap say so in words. Incomplete people stand last in every order, with what is missing named and no total. Opening a person shows the working from Compare (`src/components/Working.tsx`), not a second one. The screen uses the saved weights and says so when Compare's sliders are moved and not applied. Move the hide-names switch's state up to the app here, so T2 can use it.

**Acceptance.** Automated: every score and total matches the kickoff table; each column sorts in both directions with ties in a steady order; acceptance test 11 on this screen; no name stays on the page once names are hidden; keyboard and accessibility checks pass at desktop and phone width; thirty people and five measures fit a laptop's width. Manual (the user): taste, can you check one score at sight, 4 minutes.

### P3-T2: The one-page Summary
**Depends on:** P2-T6, P2-T7. **Model:** Opus.

What a manager takes to the meeting: the team, its period and the day it was printed; the measures with baseline, goal, weight and cap; the two plans in their sentences; how many gain and lose, the largest of each, and the costs; each person's pay under both plans with the difference, and a reason for everyone who loses (`lossReason`, shortened to one line); who was left out and why; the volume warning when it applies; the notice. The `#summary` screen shows it as it will print, with a Print button. If Compare's sliders were moved and not applied, it uses those weights and says that they are a what-if. Print it from every screen that shows and doesn't edit, and remove Compare's print styles and the comments about its full page. Name the period in full, since a printout is read later.

**Acceptance.** Automated, in Chromium, Edge and Firefox: one page on Letter and A4 for ten people, five measures and the longest names and reasons that a fixture has, also with slightly wider text; with thirty people the headings repeat on each page and no row is cut in two; every figure equals Compare's; the notice is on it; no name with names hidden. Manual (the user): taste, print it once and say whether you would take it to a meeting, 5 minutes.

### P3-T3: README, notices and the acceptance sweep
**Depends on:** P3-T1, P3-T2. **Model:** Sonnet.

- **README:** what the tool answers and for whom, a picture of the sample, what it doesn't do, that nothing entered leaves the device, how to run and test it, and where the evidence and the decisions are. Claims about research only as `docs/evidence.md` allows. The live address goes in only if the release has happened.
- **Notices:** the built site ships code under MIT and a font under the SIL Open Font License, and both ask for their license text to go with it. Generate one plain text file with the notices of everything that ships, and link it from the Sources page. A test fails when a shipped package is missing from it.
- **Sweep:** all twelve acceptance tests of the specification, as changed in `docs/decisions/kickoff.md`, in one table in this file, each with the test that proves it. Write the ones that are missing. Then read the kickoff table row by row against the app and list what differs.

**Acceptance.** Automated: every row of the table names a test that exists and passes; the README's commands work in a fresh clone. Manual (the user): none.

### P3-T4: Design round and version 1
**Depends on:** P3-T3. **Model:** Opus.

One Impeccable audit of the whole app at desktop and phone width and on paper, with at most three fixes; the rest goes to `docs/backlog.md`. Then read the code as a newcomer would: unused exports, styles and copy, two ways of doing one thing, stale comments and `shortcut:` limits that no longer hold. Remove what isn't needed. Prepare the release and report the commit. The Main Agent asks the user for the yes.

**Acceptance.** Automated: the full suite in three engines, and the smoke tests against the built page. Manual (the user): taste, a last look before the release, 3 minutes.

---

## Open questions
- None yet.
