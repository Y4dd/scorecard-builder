# Phase 1: The sample comparison

**Status:** see `PLAN.md`. **Depends on:** Phase 0 (the number model, the stack, the simulated input, `DESIGN.md`, the checked evidence). **Read first:** `CLAUDE.md`, [`../architecture.md`](../architecture.md), [`../decisions/kickoff.md`](../decisions/kickoff.md)

## Goal
Someone who opens the demo cold sees who gains, who loses and why within two minutes, then moves a weight and watches pay change. This serves priorities 1, 2 and 3.

## In scope
All scoring, payout and comparison logic; the Compare screen on the sample; the working and reason behind each payout; live sliders; explanations and the sources page; the first public release and a test with one or two managers.

## Out of scope
Saving, data entry, CSV, editing plans or measures, and printing. The sliders' Apply button waits for Phase 2, because there is nothing to save to yet.

---

## Tasks

**Order:** T1, then T2, then T3. T4, T5 and T6 build at once, since T3 leaves each its own file. Then T7, then T8. Check budget: 39 of 45 minutes.

### P1-T1: Scores and payouts
**Depends on:** P0-T1, P0-T4. **Model:** Sonnet.

Extend the P0-T4 score and payout code into `src/logic/score.ts`, `payout.ts` and `validate.ts`, on the number model from P0-T1, for all three plan types. Rules: the specification's "Scoring and payout rules" as changed by `docs/decisions/kickoff.md`. That covers the derived direction, the 4-decimal total, the optional minimum, the cap rules, Incomplete people and blank actual payouts. A score also says whether the result was below baseline or capped.

**Acceptance.** Automated: table-driven tests for every row of the kickoff sample, the specification's acceptance tests 1, 2, 4 to 9 and 11 with the reassigned names, the 120/60/4.2 case, a plan with no minimum, and each validation message. Manual (the user): none.

### P1-T2: Comparing two plans
**Depends on:** P1-T1. **Model:** Sonnet.

`src/logic/compare.ts`: each person's payout under both plans and the difference; costs if last quarter repeated, with everyone at goal, and at most; how many gain, lose or stay the same; largest gain and loss; near-misses; high scorers who lose; the volume warning. For each person who loses, it returns the facts behind the reason (which rule, which measures, which results) as data, not sentences.

**Acceptance.** Automated: every figure under the kickoff sample table, including both near-misses, Noor Hassan's flag and the $3,145.00 case; an actual-payouts plan has no at-goal or maximum cost; Incomplete people are in neither total. Manual (the user): none.

### P1-T3: The Compare screen
**Depends on:** P1-T2, P0-T6, P0-T7. **Model:** Opus.

The screen the demo opens on, following `DESIGN.md`: who gains and who loses first, then the costs, the chart and the table sorted by difference. It is labeled as a replay ("if last quarter repeated"), always shows the notice, and marks near-misses and flagged high scorers. A hide-names switch shows "Person 1", "Person 2" in entry order. Mount an empty component and copy file for each of T4, T5 and T6 (including a term component for T6 to fill in), so none of them edits this screen.

**Acceptance.** Automated: through the simulated input, every payout, cost and mark matches the kickoff table in three engines; the notice is present; no name stays on the page, including in labels and the chart's text, once names are hidden; keyboard and accessibility checks pass at desktop and phone width. Manual (the user): taste, does it look right, 4 minutes.

### P1-T4: The working behind every payout
**Depends on:** P1-T3. **Model:** Opus.

Opening a person shows the steps from result to score to total to payout, under both plans. Anyone who would lose sees a reason built from fixed sentences and the facts from T2. It names measures, results and rules, never the person. A result below baseline says so, and a near-miss says by how much and what it cost.

**Acceptance.** Automated: for all ten people, recomputing the payout from the figures shown on screen gives the payout shown, to the cent; all five people who lose have a reason; no reason contains a word from a list of judging words kept in the test. Manual (the user): taste, do the reasons sound fair and plain, 4 minutes.

### P1-T5: Live weight sliders
**Depends on:** P1-T3. **Model:** Opus.

One slider per measure. Moving one rescales the others by the P0-T1 rule and updates every figure at once. The total cost stays visible beside the sliders, and Reset returns the sample's weights. Screen readers hear the moved weight and that the others changed, without a flood of announcements.

**Acceptance.** Automated: moving each slider by mouse, keyboard and touch emulation updates every payout to what the logic gives; weights always total 100; away and back restores the start; Reset works; an update stays within the loose limit from P0-T4. Manual (the user): taste, do the sliders feel right, 3 minutes.

### P1-T6: Explanations and the sources page
**Depends on:** P1-T3, P0-T8. **Model:** Opus.

Plain explanations of baseline, goal, weight, cap and minimum where each first appears. A short "Where this comes from" page: the design rules with their sources, the limits the app must disclose, and which settings are only this tool's conventions. It uses only entries marked "checked". Add the feedback link, with its address in one place.

**Acceptance.** Automated: every source on the page exists in `docs/evidence.md` as "checked"; every term used on Compare has an explanation reachable by keyboard; the feedback link carries nothing from the scenario. Manual (the user): taste, read the demo from the top as a newcomer and say whether it is clear and the words sound right, 8 minutes. The real test of clarity is P1-T8, since the user already knows the answers.

### P1-T7: Design round
**Depends on:** P1-T4, P1-T5, P1-T6. **Model:** Opus.

First, prove that T4 and T5 work together: after slider moves, the working still recomputes by hand to the payout shown. Then one Impeccable audit of the whole demo at desktop and phone width. Make at most three fixes here; everything else goes to `docs/backlog.md`.

**Acceptance.** Automated: for all ten people after several slider moves, recomputing from the figures on screen gives the payout shown, to the cent; the full e2e suite and accessibility checks still pass. Manual (the user): none.

### P1-T8: First release and the managers' test
**Depends on:** P1-T7. **Model:** Opus.

Prepare the release and report it as ready. The Main Agent asks the user for a yes and starts the release workflow. Then check the live address in three engines, plus real Safari if P0-T5 showed that works. Write a one-page script the user can follow with one or two people who manage a team: they open the link with no introduction and talk aloud. The pass mark: within two minutes and unprompted, they say who loses the most and why. Then they move a weight and say what changed. If possible, one of them uses an iPhone, since that is the only real Safari on a phone the project gets. The script asks for no real pay data.

**Acceptance.** Automated: the live page passes the smoke tests and the data-rule tests. Manual (the user): must-pass, the managers' test, 20 minutes for two people. A miss becomes the first task of Phase 2.

---

## Open questions
- Where the feedback link goes (in `PLAN.md`).
