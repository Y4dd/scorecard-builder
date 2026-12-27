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

**Order:** T2 first, since what it needs landed first, and T1 beside it as soon as P2-T4 lands. Then T3, then T4. Check budget: 12 of 45 minutes, plus the last look before the release.

### P3-T1: The Scores screen [built 2026-12-26, manual check pending]
**Depends on:** P2-T4, P2-T7. **Model:** Opus.

One row per person: the result and the score on each measure, and the weighted total. Any column sorts, both ways, by a button in its heading, and the order is said to screen readers. The headings show each measure's weight, baseline and goal, so a score can be checked at sight. A score of 0 below the baseline and a score held at the cap say so in words. Incomplete people stand last in every order, with what is missing named and no total. Opening a person shows the working from Compare (`src/components/Working.tsx`), not a second one. The screen uses the saved weights and says so when Compare's sliders are moved and not applied. Names follow the app's hide-names switch, which T2 moves up from Compare.

**Acceptance.** Automated: every score and total matches the kickoff table; each column sorts in both directions with ties in a steady order; acceptance test 11 on this screen; no name stays on the page once names are hidden; keyboard and accessibility checks pass at desktop and phone width; thirty people and five measures fit a laptop's width. Manual (the user): taste, can you check one score at sight, 4 minutes.

**Built:** a measure has two columns, so its result and its score each sort. The table opens with the highest total first. The first click on a figure's heading puts the highest first, on the names A to Z, and the next click turns it round. People who are level keep the order they were entered in, both ways, and the Incomplete keep it at the end. Names sort by the number in them, so "Person 10" follows "Person 9" when names are hidden. The order is `aria-sort` on the heading and one sentence above the table, which everyone sees. What a score is worked out from is in the heading, and the reason for a limit is under the score. Opening someone shows Compare's working for the saved weights, with the reason for a loss, but without the sentences on near-misses, which belong to marks that only Compare has. Someone with every result but no amount for what was paid has a total here and can be opened: the last step says which amount is missing. An Incomplete person can't be opened, because there is no sum to show, and the line under them names what is missing. Five measures fit from 1024 pixels with results of up to seven characters, such as 274,400, and fewer measures with longer ones. Where they don't fit, they scroll sideways beside the names. With this sixth link, the header of an own team took two lines on phones narrower than 412 pixels, which pushed every screen down and cut the open link off from the sheet. So on a phone the links are 13px, and 12px under 375 pixels, like the tables there, 8px apart. They take one line from 360 pixels. The look is in `DESIGN.md` ("Table").

### P3-T2: The one-page Summary [built 2026-12-26, manual check pending]
**Depends on:** P2-T6, P2-T7. **Model:** Opus.

What a manager takes to the meeting: the team, its period and the day it was printed; the measures with baseline, goal, weight and cap; the two plans in their sentences; how many gain and lose, the largest of each, and the costs; each person's pay under both plans with the difference, and a reason for everyone who loses (`lossReason`, shortened to one line); who was left out and why; the volume warning when it applies; the notice. The `#summary` screen shows it as it will print, with a Print button. If Compare's sliders were moved and not applied, it uses those weights and says that they are a what-if. Print it from every screen that shows and doesn't edit, and remove Compare's print styles and the comments about its full page. Name the period in full, since a printout is read later. Move the hide-names switch's state up to the app here, so that T1 can use it.

**Acceptance.** Automated, in Chromium, Edge and Firefox: one page on Letter and A4 for ten people, five measures and the longest names and reasons that a fixture has, also with slightly wider text; with thirty people the headings repeat on each page and no row is cut in two; every figure equals Compare's; the notice is on it; no name with names hidden. Manual (the user): taste, print it once and say whether you would take it to a meeting, 5 minutes.

**Built:** `src/screens/Summary.tsx` and `summary.css`, with its words in `src/copy/summary.ts`.
- **One printout:** the page is always there behind Compare, for paper only, so the browser's own Print gives the same page as the button. Compare's print styles are gone, and its screen is the same to the pixel in three engines at four widths. The screens that edit still print as they are.
- **Addresses:** `#summary` is the own team's and `#sample-summary` the sample's, so the sample now has links to its screens too. Without a team, `#summary` shows the sample's.
- **A reason in one line** is the sum behind the pay and the measure with the largest weighted shortfall, or all that are level, as two of Jordan's are in the sample. "Weighted" is in it because the measure furthest from its goal isn't always the one that costs the most. Compare's working has the rest.
- **The first sentence** counts the measures by the weights in use, so it agrees with the table under it. Compare's counts them by the team's own, so that nothing above its sliders changes while one moves.
- **What-if weights:** where the sliders are is now kept in the app (`src/screens/moves.ts`), as is the switch for the names. Names are taken out before anything is worked out, and Apply saves into the team as it is stored, so a hidden name is never saved over.
- **The page is full:** the fullest team of ten leaves 25 pixels on Letter. There is no chart and no near-miss on it.
- **Tests read the PDFs** with `pdfjs-dist`. That showed that Firefox can't take a table inside a CSS grid over pages, so the pay table stands outside it.

### P3-T3: README, notices and the acceptance sweep [done 2026-12-26]
**Depends on:** P3-T1, P3-T2. **Model:** Sonnet.

- **README:** what the tool answers and for whom, a picture of the sample, what it doesn't do, that nothing entered leaves the device, how to run and test it, and where the evidence and the decisions are. Claims about research only as `docs/evidence.md` allows. The live address goes in only if the release has happened.
- **Notices:** done (side job, 2026-12-26): the build writes `third-party-notices.txt` from what it bundles, and the Sources page links it.
- **Sweep:** all twelve acceptance tests of the specification, as changed in `docs/decisions/kickoff.md`, in one table in this file, each with the test that proves it. Write the ones that are missing. Then read the kickoff table row by row against the app and list what differs.

**Acceptance.** Automated: every row of the table names a test that exists and passes; the README's commands work in a fresh clone. Manual (the user): none.

**Built:** `README.md`, with its picture in `docs/readme-compare.webp`, and the two lists below. All twelve tests already existed, so none was written. No check keeps the table in step when a test is renamed.

**The specification's acceptance tests,** as `docs/decisions/kickoff.md` changes them. Each was opened and run on its own.

| # | What it asks | The test that proves it |
|---|---|---|
| 1 | Tom Walsh (the specification's Dana Reyes): scores 120, 10 and 16.67, total 56, Plan A $500, Plan B $280 | `src/logic/payout.test.ts`: "the sample row for Tom Walsh" |
| 2 | Priya Nair (its Sam Okafor): total 88, Plan A $0, Plan B $440 | `src/logic/payout.test.ts`: "the sample row for Priya Nair" |
| 3 | The sample: Plan A $2,500.00, Plan B $2,652.50, three gain, five lose, two unchanged | `e2e/compare.spec.ts`: "the sample shows every payout, both totals and the notice" |
| 4 | Lower is better: baseline 10, goal 6, result 7 scores 75 | `src/logic/score.test.ts`: "a score, and whether the result was below baseline or capped" |
| 5 | A result below baseline scores 0 | `src/logic/score.test.ts`: "a score, and whether the result was below baseline or capped" |
| 6 | A total of 45 under a minimum of 50 pays $0 | `src/logic/payout.test.ts`: "the scorecard minimum and cap" |
| 7 | A total of 130 under a 120% cap pays 120% | `src/logic/payout.test.ts`: "the scorecard minimum and cap" |
| 8 | Weights totaling 90 block saving, and the total is shown | `e2e/measures.spec.ts`: "weights that total 90% aren’t saved, and the total is named" |
| 9 | A goal equal to the baseline is an error on that measure | `e2e/measures.spec.ts`: "a goal equal to the baseline is marked at that measure alone" |
| 10 | A CSV with a value that isn't a number in row 3 is rejected, naming the row and column | `e2e/import.spec.ts`: "a file with a fault changes nothing, and says the row and the column" |
| 11 | Someone with a blank result is Incomplete and left out of plan totals | `e2e/scores.spec.ts`: "acceptance test 11: with a blank result someone is Incomplete, last, and has no total"; `src/logic/compare.test.ts`: "someone with a missing result is left out of both plans and their costs" |
| 12 | A slider moved and the page left without Apply leaves the saved weights unchanged | `e2e/anyTeam.spec.ts`: "a slider moved and not applied leaves what is stored as it was" |

**What differs from the kickoff table,** read row by row against the built app:
- **"Nothing you enter leaves this device"** was missing when this was read, and P2-T8 added it: in the header beside "Make this mine" before there is a team, and in the footer of every other screen (`e2e/team.spec.ts`, "every screen says once that nothing entered leaves the device").
- **"Hide names" doesn't reach Measures, People or Plans.** They keep the names, on screen and if printed, as this phase settled at its start: they are for editing.

Every other row is as the table has it, the sample's figures included.

### P3-T4: Design round and version 1 [built 2026-12-26, manual check pending]
**Depends on:** P3-T3. **Model:** Opus.

One Impeccable audit of the whole app at desktop and phone width and on paper, with at most three fixes; the rest goes to `docs/backlog.md`. Then read the code as a newcomer would: unused exports, styles and copy, two ways of doing one thing, stale comments and `shortcut:` limits that no longer hold. Remove what isn't needed. Prepare the release and report the commit. The Main Agent asks the user for the yes.

**Acceptance.** Automated: the full suite in three engines, and the smoke tests against the built page. Manual (the user): taste, a last look before the release, 3 minutes.

**Built:** the audit, three fixes on paper, one bug fix, four faults from a code read and a clean-up.
- **The audit** covered all eleven screens, the sample's four and an own team's seven (twelve people, five measures), at 1366 and 375 pixels and on paper: 19 of 20.

  | Dimension | Score | Key finding |
  |---|---|---|
  | Accessibility | 4/4 | the engine finds nothing on any screen, at either width |
  | Performance | 4/4 | 54 KB of script and 7 KB of styles, zipped; no images |
  | Theming | 4/4 | every color and size comes from the theme, on paper too now |
  | Responsive | 3/4 | nothing scrolls sideways from 320 pixels or at 200% text; on a phone, long names are cut in the chart |
  | Implementation integrity | 4/4 | one system on every screen; the detector finds nothing |

- **The three fixes** are all for the screens that print as they are. A ticked box printed empty, because the tick was a background; it is a border now. Buttons that do nothing on paper printed too, and are left out. A measure or a plan could be cut in two by the end of a page. Their small text is 12 pixels on paper now, as `DESIGN.md` has it, and Plan A's square prints empty everywhere, the Summary included. One test in `e2e/print.spec.ts` covers all three.
- **A real bug behind the WebKit test that failed now and then:** a heading in Scores that got the focus by Tab could stay under the names. People had the cure already, so both use it now (`src/screens/focused.ts`). This is outside the three fixes, because a release needs a test run that can be trusted.
- **Four faults from an independent read of the code,** which the Main Agent sent to this task because they shouldn't be in a release. Each was a failing test first.
  - While a change can't be saved, Compare, Scores and the Summary show the last version that could be. Now they say so, on screen in the line under the header and on paper beside the notes on sample data and what-if weights. The Summary's lines stand a little closer for it (1.25 instead of 1.3), and ten people still fit one page, with 17 pixels to spare on Letter.
  - With names hidden, the "Not saved yet" line could name somebody. Now it says "A person" where nothing is typed in.
  - No field is checked for spelling, because Chrome's enhanced spell check would send names to Google. It is off unless somebody turns it on.
  - "Make this mine" no longer keeps the sample's period, which nothing pointed out. It starts blank: "If this period repeated".
- **The clean-up:** one list format and one date format instead of four and three, one rule for the line under a screen's title instead of four, two types no longer exported, and one class and one style that did nothing. `docs/architecture.md` had a copy of the core types and a planned file layout; it now points to `src/types.ts` and shows the layout there is. Exports that only a test uses stay, because the tests need them. All `shortcut:` limits were read, and all still hold.
- **Not fixed:** five smaller findings are in `docs/backlog.md` under "Phase 3 audit".

---

## Open questions
- None yet.
