# Phase 2: Your own team

**Status:** see `PLAN.md`. **Depends on:** Phase 1 (the logic, the Compare screen, what the managers' test showed). **Read first:** `CLAUDE.md`, [`../architecture.md`](../architecture.md), [`../decisions/kickoff.md`](../decisions/kickoff.md)

## Goal
A manager enters or imports their own team and compares their current plan with a scorecard in under thirty minutes, without losing work. This serves priority 4.

## In scope
Saving one working scenario, file export and import, and the Measures, People and data, and Plans screens.

## Out of scope
The Scores screen, printing, several saved scenarios, several periods, and team-level measures.

---

## Tasks

Outline only. The Main Agent writes the briefs when the phase starts, after the managers' test. If that test missed, its fix comes first and one task below moves to Phase 3.

**Order:** T1 first, then T2 to T5, then T6 and T7, then T8. Check budget: to plan, 45 minutes at most.

### P2-T1: Saving one scenario safely
**Depends on:** P1-T1. **Model:** Opus.

To write at the phase's start. Must cover: a storage key prefixed for this project (all the account's Pages sites share one store), versioned migrations, full or blocked storage, unreadable data kept aside, two tabs open at once, and "Make this mine" from the sample. `validate()` doesn't catch a compared plan that no longer exists, or two results for one person and measure, so reading saved data must (P1-T1). From here on a scenario can have someone missing a result, so Compare must say who was left out and why (`compare().leftOut`), as the kickoff requires.

### P2-T2: Export, import and the backup prompt
**Depends on:** P2-T1. **Model:** Opus.

To write at the phase's start. Must cover: the prompt that Safari's seven-day deletion calls for, and asking before an import replaces work. An imported file needs the same two checks as saved data (P2-T1).

### P2-T3: The Measures screen and checklist
**Depends on:** P2-T1. **Model:** Opus.

To write at the phase's start. Must cover: weights totalling 100, the direction in words, baseline source and periods, the team's spread, the volume mark, and the checklist from `docs/evidence.md`.

### P2-T4: The People and data screen
**Depends on:** P2-T1. **Model:** Opus.

To write at the phase's start. Must cover: the results grid, Incomplete people and actual payouts typed by hand.

### P2-T5: CSV import with a preview
**Depends on:** P2-T4. **Model:** Opus.

To write at the phase's start. Must cover: nothing imported until every row is valid, spreadsheet row numbers, `actual_payout`, and files saved by real Excel and Google Sheets (accents, semicolons, "$500.00", "62%", line breaks in a cell).

### P2-T6: The Plans screen
**Depends on:** P2-T1. **Model:** Opus.

To write at the phase's start. Must cover: three plan types, the optional minimum, and choosing the two to compare. `validate()` accepts a negative minimum, and gives two messages for a negative cap (P1-T1): settle both here.

### P2-T7: Apply on the sliders
**Depends on:** P2-T3. **Model:** Opus.

To write at the phase's start. Must cover: weights saved only on Apply, and unchanged when the page is left without it.

### P2-T8: Design round and release
**Depends on:** P2-T2, P2-T5, P2-T6, P2-T7. **Model:** Opus.

To write at the phase's start.

---

## Open questions
- None yet.
