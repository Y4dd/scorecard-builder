# Phase 2: decisions

What each task decided is in its `Built:` lines in [`docs/phases/phase-2-your-own-team.md`](../phases/phase-2-your-own-team.md). These reach beyond one task and are still in force.

- 2026-12-26: **An own team saves itself** whenever it is valid, with no Save button, and the sample has no edit screens (details in Phase 2's "Settled at the start").
- 2026-12-26: **The sample has its own address, `#sample`** (P2-T1). The other screens' addresses show it while there is no team, so a shared link always opens on something.
- 2026-12-26: **Screens read and change the team only through `src/screens/props.ts`** (P2-T1). The store saves each change once it has no problems, and the line under the header says why when it doesn't.
- 2026-12-26: **"Nothing you enter leaves this device" stands on every screen** (P2-T8, found by P3-T3): beside "Make this mine" before there is a team, and in the footer afterwards.
- 2026-12-26: **Large browser test runs stay off this PC.** Windows crashed (stop code 0x34) while several ran at once, cause not proven. Sessions run `check` and the specs they touch, with two workers, and CI runs the full suite on every push.
