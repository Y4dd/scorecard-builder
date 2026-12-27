# Phase 1 decisions and findings

## Design audit (2026-12-26, P1-T7)

One Impeccable audit of the whole demo in the Form theme, by an agent that had not seen it before and read the page as a newcomer before it read any project file. It scored 15 of 20: accessibility 3, performance 4, theming 3, small screens 2, consistency with `DESIGN.md` 3 (each out of 4).

**Checked,** in Playwright's Chromium, and in Firefox and WebKit where the engine could matter: Compare as it opens, after moves, at 0% and 100% and with a slider held; one person and all ten opened; every explanation; the sources page; 1366 by 650, 1280 by 800, 390 by 664 and 360 by 640; keyboard only, text at 200%, 320 pixels wide, high contrast and reduced motion. With names hidden, the accessibility engine found nothing at any size, closed or opened, and no name was left in the page.

**What the newcomer's reading found:** who loses the most took seconds. Why took 720 pixels of scrolling and a click, and the most obvious things to click, that person's name in the result and in the chart, do nothing. After a weight move, the largest text on the page usually says the same as before ("3 people gain, 5 people lose" at 54 of the 101 positions of Tickets closed), so nothing told what had changed. An agent reading pictures can't say how long a real person looks, or whether they would touch a slider unprompted. The managers' test (P1-T8) will.

**Three fixes,** chosen for that test:
1. **The largest loss says why.** The line below it gives the total score and what Plan B pays for it. This includes who is named: when several people are level, the page now counts them. It used to name the one entered first, at 157 of 303 slider positions, so after a move toward quality it could seem that someone new lost the most.
2. **A move says what it changed.** Two lines above the sliders name the person whose pay moved the most since the starting weights, from what to what.
3. **The plans are introduced.** The first sentence now says that a scorecard of three measures replaces a bonus on one. It used to say "Plan B in place of Plan A".

At all 303 positions, in all four themes, these lines keep their height, so the sliders stay where they are.

**Everything else went to [`../backlog.md`](../backlog.md), as fourteen entries.** Two are marked for before the first release: scrolling a phone past the sliders changes the weights, and the Theme menu is the first thing on the page. No entry that was already there ranked among the first three.

**For Phase 2:** the new lines in `src/copy/compare.ts` and `src/logic/compare.ts` fit the sample's two plans, and `shortcut:` comments say what is missing. A long name would wrap above the sliders and move them.

**Not checked:** a real phone, iPhone Safari, Windows high contrast on a real PC, or a screen reader. The other three themes were looked at only after the fixes.

## Decisions log, moved from `PLAN.md` at the end of Phase 2

- 2026-12-26: **Gains and losses never get a color of their own** (P0-T7). A square repeats the bar of the plan that pays that person more, and the sign always stays.
- 2026-12-26: **The font is Public Sans, in place of Inter** (P0-T7). `docs/architecture.md` has the new font row, plus `src/themes/` and `src/styles.css` in the code layout.
- 2026-12-26: **People keep their places while a slider moves,** and the list re-sorts when it is let go, so one person can be followed. The user judges it in P1-T5's taste check.
- 2026-12-26: **The volume warning sits below the sliders** (P1-T3), because it can come and go as they move, and nothing above a slider may change height.
- 2026-12-26: **The printed page is nearly full** with ten people and five marks (P1-T3). Anything Phase 3 adds to it must replace something or be made smaller.
- 2026-12-26: **A slider moved by hand lands on whole percents,** while the other weights keep tenths (P1-T5). Once a slider left on a tenth is moved, only Reset restores the start.
- 2026-12-26: **The address's hash picks the screen** (P1-T6): `#sources`, and anything else shows Compare. Compare stays mounted behind the others, so its sliders and opened people survive. Phase 2's screens follow this.
