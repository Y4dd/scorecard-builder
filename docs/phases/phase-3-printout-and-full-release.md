# Phase 3: The printout and full release

**Status:** see `PLAN.md`. **Depends on:** Phase 2 (own data, saved plans). **Read first:** `CLAUDE.md`, [`../architecture.md`](../architecture.md), [`../decisions/kickoff.md`](../decisions/kickoff.md)

## Goal
A manager takes a one-page comparison to a decision meeting, and version 1 is complete against the specification. This serves priority 5.

## In scope
The Scores screen, the Summary printout, the README and a sweep of the specification's acceptance tests.

## Out of scope
Everything in the specification's "Later versions".

---

## Tasks

Outline only. The Main Agent writes the briefs when the phase starts.

**Order:** T1 and T2 at once, then T3, then T4. Check budget: to plan, 45 minutes at most.

### P3-T1: The Scores screen
**Depends on:** P2-T4. **Model:** Opus.

To write at the phase's start. Must cover: sorting by any column, Incomplete marks, and the working panel reused from P1-T4.

### P3-T2: The one-page Summary
**Depends on:** P2-T6. **Model:** Opus.

To write at the phase's start. Must cover: one page on Letter and A4 for ten people, what happens with more people, the notice, a reason for everyone who loses, and hidden names. Its content and page count are checked automatically.

### P3-T3: README and acceptance sweep
**Depends on:** P3-T1, P3-T2. **Model:** Sonnet.

To write at the phase's start. Must cover: all twelve acceptance tests as changed at kickoff, each linked to the test that proves it.

### P3-T4: Design round and version 1 release
**Depends on:** P3-T3. **Model:** Opus.

To write at the phase's start.

---

## Open questions
- None yet.
