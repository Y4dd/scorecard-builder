# Phase 1: The sample comparison

**Status:** see `PLAN.md`. **Depends on:** Phase 0 (the number model, the stack, the simulated input, `DESIGN.md`, the checked evidence). **Read first:** `CLAUDE.md`, [`../architecture.md`](../architecture.md), [`../decisions/kickoff.md`](../decisions/kickoff.md)

## Goal
Someone who opens the demo cold sees who gains, who loses and why within two minutes, then moves a weight and watches pay change. This serves priorities 1, 2 and 3.

## Settled in Phase 0
Details are in [`../decisions/phase-0.md`](../decisions/phase-0.md).
- **Numbers:** weights are whole tenths of a percent, scores and totals whole ten-thousandths of a point, money whole cents. Beside a payout, show scores and totals with up to 4 decimals, never rounded to one. The working says that the total is rounded to 4 decimals, and shows no rounded points per measure.
- **Sliders:** keep the whole object `moveWeight` returns in the screen's state, not only its weights, or moving away and back won't restore the start.
- **Gains and losses** have no color of their own. A square repeats the bar of the plan that pays that person more, and the sign stays.
- **Theme colors** are hex, `rgb()` or `hsl()`, because the accessibility engine can't read others. It skips text inside an SVG, so chart text uses `currentColor`.
- **Words:** the scoring model is "adapted from the objective matrix", never "the standard OBM method". A result at the baseline earns nothing on that measure. The volume warning says "can", never "will". Results may be said to bunch at a line, but thresholds aren't called bad. A reason helps a manager explain a loss; the copy never promises calmer reactions.
- **The built page** loads only its own files, so no `data:` images or fonts.
- **The design audit** left findings for T3, T5, T6 and T8 in [`../backlog.md`](../backlog.md), each naming its task. Do yours with the task and delete the entry.
- **Release (P1-T8):** the release workflow opens the build in real Safari by itself.

## In scope
All scoring, payout and comparison logic; the Compare screen on the sample; the working and reason behind each payout; live sliders; explanations and the sources page; the first public release and a test with one or two managers.

## Out of scope
Saving, data entry, CSV, editing plans or measures, and printing. The sliders' Apply button waits for Phase 2, because there is nothing to save to yet.

---

## Tasks

**Order:** T1, then T2, then T3. T4, T5 and T6 build at once, since T3 leaves each its own file. Then T7, then T8. Check budget: 39 of 45 minutes.

### P1-T1: Scores and payouts [done 2026-12-26]
**Depends on:** P0-T1, P0-T4. **Model:** Sonnet.

Extend the P0-T4 score and payout code into `src/logic/score.ts`, `payout.ts` and `validate.ts`, on the number model from P0-T1, for all three plan types. Rules: the specification's "Scoring and payout rules" as changed by `docs/decisions/kickoff.md`. That covers the derived direction, the 4-decimal total, the optional minimum, the cap rules, Incomplete people and blank actual payouts. A score also says whether the result was below baseline or capped.

**Acceptance.** Automated: table-driven tests for every row of the kickoff sample, the specification's acceptance tests 1, 2, 4 to 9 and 11 with the reassigned names, the 120/60/4.2 case, a plan with no minimum, and each validation message. Manual (the user): none.

**Built:** `scorePerson` gives each measure's score with whether it was below baseline or capped, and no total for an Incomplete person; below baseline is read from the result, because a result a hair under it rounds to a score of 0 either way. `compare()` lists Incomplete people and blank actual payouts in `leftOut` with the reason, which the screen doesn't show yet. `validate()` returns a code and what it is about, worded in `src/copy/validate.ts`. Besides the documented rules it refuses text that isn't a number, money that is negative or not whole cents, and a threshold with no measure, because each would stop or corrupt a comparison. The Measures screen's warnings are left to Phase 2. Nothing is saved yet, so the new plan type needs no migration.

### P1-T2: Comparing two plans [done 2026-12-26]
**Depends on:** P1-T1. **Model:** Sonnet.

`src/logic/compare.ts`: each person's payout under both plans and the difference; costs if last quarter repeated, with everyone at goal, and at most; how many gain, lose or stay the same; largest gain and loss; near-misses; high scorers who lose; the volume warning. For each person who loses, it returns the facts behind the reason (which rule, which measures, which results) as data, not sentences.

**Acceptance.** Automated: every figure under the kickoff sample table, including both near-misses, Noor Hassan's flag and the $3,145.00 case; an actual-payouts plan has no at-goal or maximum cost; Incomplete people are in neither total. Manual (the user): none.

**Built:** `compare()` gives each person their scores and, for each plan, how its rule came out, so a reason and the working read the same data, and nothing is worded. At-goal and maximum costs cover the same people as the replay cost, so the three can sit side by side, and are null for actual payouts; the maximum is what the measure caps add up to under the weights in use. "Top quarter" is of the people compared, and everyone level with the last of them counts, so a team that all ties is all flagged. A scorecard's volume warning looks at the measures weighted above 0. A near-miss is judged on scores before the floor and cap, with exactly 5 points included, and it can be worth $0 if there was nothing to win.

### P1-T3: The Compare screen [built 2026-12-26, manual check pending]
**Depends on:** P1-T2, P0-T6, P0-T7. **Model:** Opus.

The screen the demo opens on, following `DESIGN.md`: who gains and who loses first, then the costs, the chart and the table sorted by difference. It is labeled as a replay ("if last quarter repeated"), always shows the notice, and marks near-misses and flagged high scorers. A hide-names switch shows "Person 1", "Person 2" in entry order. Mount an empty component and copy file for each of T4, T5 and T6 (including a term component for T6 to fill in), so none of them edits this screen.

**Acceptance.** Automated: through the simulated input, every payout, cost and mark matches the kickoff table in three engines; the notice is present; no name stays on the page, including in labels and the chart's text, once names are hidden; keyboard and accessibility checks pass at desktop and phone width. Manual (the user): taste, does it look right, 4 minutes.

**Built:** the page opens on how many people gain and how many lose, as its largest text, each with the largest change below it. On a laptop that sits beside the costs and the notice, and all ten people still fit in the chart in a 1366 by 650 window. On a phone the result and the costs fill the first screen, so the bars now start below it, and the phone test asks for that instead of the first bar. A near-miss or a high score with lower pay is a sentence under that person's row, stating the result, the rule and the pay there. It has no icon or color, and never says "lost", because a near-miss can be worth $0. The volume warning is on this screen because no other task had it. It links its study, and sits below the sliders because it can come and go as they move. Hidden names are replaced before anything is worked out, so no part of the page receives one, and the paper follows the screen. The list is sorted by its own copy of the weights, so P1-T5 can keep people in place while a slider moves. To stay on one printed page at the fullest slider position (five marks), the result prints beside the costs and the chart is a little smaller. People left out for a missing result aren't listed yet, since the sample has none: that comes with entering a team (Phase 2).

### P1-T4: The working behind every payout [built 2026-12-26, manual check pending]
**Depends on:** P1-T3. **Model:** Opus.

Opening a person shows the steps from result to score to total to payout, under both plans. Anyone who would lose sees a reason built from fixed sentences and the facts from T2. It names measures, results and rules, never the person. A result below baseline says so, and a near-miss says by how much and what it cost.

**Acceptance.** Automated: for all ten people, recomputing the payout from the figures shown on screen gives the payout shown, to the cent; all five people who lose have a reason; no reason contains a word from a list of judging words kept in the test. Manual (the user): taste, do the reasons sound fair and plain, 4 minutes.

**Built:** a person's name in the payout table is a button that opens their working under their row, and any number can be open at once. The working has three steps: each result to its score, the scores times the weights to the total, and each plan's rule to what it pays. Every figure used is shown as it is used, with scores and the total to 4 decimals and a note that says so. There are no points per measure, because rounding those changes payouts. A test reads the page and redoes all three steps in whole numbers, without the app's logic, for all ten people at the start and after four sets of slider moves. That is also the first thing P1-T7 asks for. The reason comes first in the working of anyone who loses. It says what each plan pays and by which rule, then lists the results short of their goal, the one that lowers the total most first, with any that is below its baseline. A near-miss keeps its sentence under the person's figures, which gives the distance and the amount, and the reason only points to it. The wording also covers measures where lower is better, a total over the plan's cap, the two plans swapped, and actual payouts, none of which the sample has. The working isn't printed, because the page is full. Phase 3's printout needs a reason for everyone who loses, and can take it from `lossReason` in `src/copy/working.ts`. The caption's hint now says that a name can be chosen, and screen readers hear that part. No real screen reader was tried.

### P1-T5: Live weight sliders [built 2026-12-26, manual check pending]
**Depends on:** P1-T3. **Model:** Opus.

One slider per measure. Moving one rescales the others by the P0-T1 rule and updates every figure at once. People keep their places while it moves, and the list re-sorts when it is let go. The total cost stays visible beside the sliders, and Reset returns the sample's weights. Screen readers hear the moved weight and that the others changed, without a flood of announcements.

**Acceptance.** Automated: moving each slider by mouse, keyboard and touch emulation updates every payout to what the logic gives; weights always total 100; away and back restores the start; Reset works; an update stays within the loose limit from P0-T4. Manual (the user): taste, do the sliders feel right, 3 minutes.

**Built:** a slider moves by whole percents, by mouse, touch and keyboard, and the others still take tenths. An arrow key goes to the next whole percent, also from a tenth. The cost: a slider that another one left on a tenth, such as 27.5%, can't be put back there by hand once it has been moved. From then on, moving the first one back doesn't restore the start, and only Reset does. Moving a single slider away and back still restores it. People keep their places in the chart and the table until the slider is let go: when the button or finger lifts, wherever it is by then. By keyboard that is one second after the last key press, or on leaving the slider, because browsers end a move at every press and ten presses would shuffle the list ten times. The lines between those who gain, stay the same and lose look like ordinary lines until then. The page gives screen readers one message per finished move, with the moved weight and what the others are now, besides the value the slider itself reports. No real screen reader was tried. Reset is on the panel's heading line. The total cost is one line on the page under the panel, not in it, because white means "you can change this". The hint is shorter and each slider is 4 pixels less tall, so in Form all of it and all ten people fit in a 1366 by 650 window. A finger's drag is tested in Chromium only, since Playwright can only tap in the other two.

### P1-T6: Explanations and the sources page [built 2026-12-26, manual check pending]
**Depends on:** P1-T3, P0-T8. **Model:** Opus.

Plain explanations of baseline, goal, weight, cap and minimum where each first appears. A short "Where this comes from" page: the design rules with their sources, the limits the app must disclose, and which settings are only this tool's conventions. It uses only entries marked "checked". Add the feedback link, with its address in one place.

**Acceptance.** Automated: every source on the page exists in `docs/evidence.md` as "checked"; every term used on Compare has an explanation reachable by keyboard; the feedback link carries nothing from the scenario. Manual (the user): taste, read the demo from the top as a newcomer and say whether it is clear and the words sound right, 8 minutes. The real test of clarity is P1-T8, since the user already knows the answers.

**Built:** six words have an explanation: goal, total score, cap, minimum, weight and baseline. Each is a dotted word that opens a sentence or two over the page, so no slider or column moves. The browser's own popover does the opening, closing and placing, in all three engines, with nothing to maintain. A browser too old to place it shows it at the bottom of the window. Screen readers read the explanation with the word, open or not; no real one was tried. Plan B's sentence now names the cap and the minimum, so they can be explained where they first appear, and is reworded to stay on one line in Form at 1366 pixels wide. A longer hint at the top would have pushed the tenth person off that first screen, so the table's hint is what says that dotted words open. "Threshold" isn't explained: the brief doesn't list it, and Plan A's sentence says what it is. The sources page is at `#sources`, so it works on GitHub Pages, from a shared link and after a reload without a server rule. The comparison stays on the page behind it, and coming back finds the sliders, the opened people and the place on the page as they were. A reload starts at the top, since the app now keeps the place itself. The page starts with what the research can't tell, then gives each rule the app follows today with its support and sources, where the scoring comes from, and all eight of the tool's own choices. It says which sources were read as a summary only. A test holds every source to its "checked" row in `docs/evidence.md`, and the counts of limits and choices to its lists. That the wording is no stronger than those rows was checked by reading. The checklist's sources (Christ 2016, Hekman 2010) aren't there, since the checklist comes in Phase 2. The volume warning still links straight to its study. The feedback link says it is public, because anyone can read a GitHub issue. Its address is in `src/copy/app.ts` only.

### P1-T7: Design round [done 2026-12-26]
**Depends on:** P1-T4, P1-T5, P1-T6. **Model:** Opus.

First, prove that T4 and T5 work together: after slider moves, the working still recomputes by hand to the payout shown. Then one Impeccable audit of the whole demo at desktop and phone width. Make at most three fixes here; everything else goes to `docs/backlog.md`.

**Acceptance.** Automated: for all ten people after several slider moves, recomputing from the figures on screen gives the payout shown, to the cent; the full e2e suite and accessibility checks still pass. Manual (the user): none.

**Built:** the hand-made sums of P1-T4 now also run while a slider is held by the mouse, and after moves by keyboard, before and after the list is sorted. The audit is in [`docs/decisions/phase-1.md`](../decisions/phase-1.md). Its three fixes answer what the managers' test asks. The first lines say what kind of plan replaces which. The largest loss says why on the line below it, and several people who are level are counted, because naming one of them was wrong at half of all slider positions. Two lines above the sliders say whose pay a move changed the most, from what to what. That is measured against the starting weights and not the last move, so Reset clears it and it needs nothing remembered. To make room in the 1366 by 650 window, "invented" moved into the team's heading, "2 stay the same" became "2 the same" beside the count who lose, and the sliders start a little higher. On paper that count shares the reason's line and the titles are smaller, because Plain ran to a second page on CI's Linux. The print test now prints slightly wider text, which showed the same on Windows. Everything else went to the backlog, as fourteen entries.

### P1-T8: First release and the managers' test [built 2026-12-27, manual check pending]
**Depends on:** P1-T7. **Model:** Opus.

Prepare the release and report it as ready. The Main Agent asks the user for a yes and starts the release workflow. Then check the live address in three engines; real Safari is part of the release workflow. Write a one-page script the user can follow with one or two people who manage a team: they open the link with no introduction and talk aloud. The pass mark: within two minutes and unprompted, they say who loses the most and why. Then they move a weight and say what changed. If possible, one of them uses an iPhone, since that is the only real Safari on a phone the project gets. The script asks for no real pay data.

**Acceptance.** Automated: the live page passes the smoke tests and the data-rule tests. Manual (the user): must-pass, the managers' test, 20 minutes for two people. A miss becomes the first task of Phase 2.

**Built:** version 1 is live at <https://y4dd.github.io/scorecard-builder/> since 2026-12-27, from commit `280b058`, with the user's yes. It has every screen of Phases 1 to 3, in place of the smaller first release planned here. [The release run](https://github.com/Y4dd/scorecard-builder/actions/runs/52097124874) opened the build in real Safari, which drew it, and then deployed. On the live address, `e2e/requests.spec.ts` and the two tests of `e2e/smoke.spec.ts` that can run there passed in three engines, and all eight files served are byte for byte the build of that commit. The managers' test is in `docs/manual-tests/P1-T8.md`.

---

## Open questions
- Where the feedback link goes (in `PLAN.md`).
