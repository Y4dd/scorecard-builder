# Backlog

Work found along the way that no phase holds yet: audit findings past a phase's three fix tasks, flaky tests, ideas. Each entry: **a bold title** (source, date), then what and why in a few lines. The next phase's planning reads this; check-free entries are what idle workers and nightly `/goal` runs take. Delete an entry in the commit that does it.

- **Form's grid lines may be too faint** (Phase 0 audit, 2026-12-26, asked in `docs/manual-tests/P0-T7.md`, step 5): they are white on pale blue, so a bar is hard to trace down to its dollar amount. Darker lines would change the look, and white would then mean only "you can change this".
- **The table explains the wrong people first** (Phase 1 audit, 2026-12-26): three people have a sentence under their figures without a click, and the only one of them who loses has the smallest loss. The person who loses the most has none until opened.
- **"Not saved yet" scrolls out of sight** (second first-visit walkthrough, 2026-12-27): it is at the top of the page, and somebody who fills in the People table is far below it.
- **One open problem holds back all that is typed after it** (second first-visit walkthrough, 2026-12-27): nothing is saved until it is put right, so a browser that crashes loses everything since.
- **A mistyped number is blank when you come back to the screen** (second first-visit walkthrough, 2026-12-27): the team only knows that it isn't a number, so the text is gone and the error stays (the `shortcut:` at `NumberField`, `src/components/Field.tsx`).
- **"Ten people print on one A4 page" may fail over midnight** (half-typed values, 2026-12-27): it failed once in Firefox in a run that went past midnight, then passed five times. It compares two prints that both have the day's date. That is the likely cause, but nobody saw the line that differed.
- **The Summary's fullest page has 1px left on Letter** (half-typed values, 2026-12-27): with every note, and what is still the sample's on two lines. `e2e/print.spec.ts` checks it, so the next line that is added there fails.
- **The paste window doesn't name `actual_payout`** (first-visit walkthrough's fixes, 2026-12-27): a team that compares what was actually paid, and pastes people without that column, has everyone left out until the amounts are typed. Check-free.
