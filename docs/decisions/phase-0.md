# Phase 0: findings

## P0-T2: Stack and the real check (2026-12-26)

**What `check` runs, in order:** `tsc` (type check only), `biome ci --error-on-warnings` (lint and format), `node --test` on `src/**/*.test.ts`, then on `scripts/*.test.mts`. `npx biome check --write` fixes format.

**Tried in a clean clone on Windows:** `npm ci` set `core.hooksPath` to `.githooks`, `check` passed and `build` wrote `dist/`. A planted type error, lint error, format error, failing test (in a nested folder) and MPL-2.0 license each failed `check` at its own step.

**Licenses:** `scripts/licenses.test.mts` reads every package in the lockfile, other platforms' included. Today: MIT, Apache-2.0, `MIT OR Apache-2.0`, ISC, BSD-3-Clause, and OFL-1.1 for the font. It doesn't see code a package bundles inside itself.

**For later tasks:**
- `tsc` and Biome look only at `src/`, `scripts/`, `e2e/` and root files, so a run in the main folder skips `.claude/worktrees/`.
- Imports need the file extension (`./rounding.ts`), because Node runs the files as they are.
- `e2e` builds the site and serves `dist/` on a port derived from the folder's path, so sessions testing at once don't share a server.
- A new PC needs `npx playwright install chromium firefox webkit` once.
- Vite's `base` is still `/`. P0-T5 sets the Pages sub-path.
- npm 11.19.0 warns that esbuild's install script isn't approved. It was left unapproved; install and build work.
- A checkout made before this needs `npm ci`, or the pre-push hook's `check` fails.

## P0-T8: Check the evidence (2026-12-26)
The result is [`../evidence.md`](../evidence.md): 29 sources checked, 11 of them as a free paper or article and 18 as an abstract, and 7 dropped. No course readings were shared, so none were used.

### What happened to each rule
No rule lost its support. Two got narrower wording and one checklist question changed.

| Rule | Result | What it means for the design |
|---|---|---|
| R1. Explain losses | Stronger: two field studies of pay cuts and pay freezes were added (Greenberg 1990, Schaubroeck 1994) | The studies tested people explaining a decision and how it was made. The app's reason helps a manager explain a loss; it isn't the explanation, and the copy must not promise calmer reactions |
| R2. Warn when only volume is paid | Still mixed. Freeman 2021 adds direct support; three reviews of incentives in general show no average harm to quality | Keep the warning, worded as "can", never "will" |
| R3. A replay, not a forecast | Stronger: in Freeman 2021 results rose sharply after the plan changed. In Sandvik 2021 they barely moved among those who stayed | Compare can give two reasons a replay isn't a forecast: one period is noisy, and people may work differently |
| R4. Show the working | Two more surveys, still only correlations | No change |
| R5. No hidden cliffs | Contested. The best field study of a threshold bonus found it paid off | Keep the optional minimum and the near-miss marks as disclosure. The copy must not call thresholds bad, and "off for new plans" is now listed as this tool's convention |

### Corrections that matter most
- **The scoring model isn't "a long-standing OBM method".** It is adapted from the objective matrix, which came from productivity measurement. Treating that as the same method as Abernathy's performance matrix is this task's reading, not a sourced fact. By the one source that gives the scale (Dewi 2020, a secondary source), the matrix gives current performance 3 out of 10; this app gives the baseline 0. So the words that explain "baseline" (P1-T6) and the Measures screen (P2-T3) should say that a result at the baseline earns nothing on that measure, and that the baseline is where earning starts, not necessarily the team's usual result.
- **"Would feedback alone do the job, without pay?"** went further than its source, which tested feedback on one part of a task beside pay on another. The checklist now asks "Could this measure get feedback instead of pay?"
- **The two feedback-frequency studies didn't disagree.** By OpenAlex's copy of its abstract, Johnson 2008 compared feedback with none, not how often it is given. The app still makes no claim about frequency.
- **Larkin 2014** is about an accelerating commission, not a bonus.
- **The scorecard-pay limit** now rests on Griffith & Neely 2009 and Ittner 2003, which studied scorecards tied to pay. By OpenAlex's copy of its abstract, Griffin 2019 studied scorecard feedback and a lottery.
- **The item listed as unverified**, Abernathy's twelve-organization study, stays unusable: it is a book chapter with no readable copy found, so it is dropped.
- **"Bigger bonuses work better"** stays off limits. Its old source, Bucklin & Dickinson 2001, is dropped; Kim 2022 now carries the point.

### What the OBM literature adds
Searched on 2026-12-26: titles in the *Journal of Organizational Behavior Management* through Crossref and OpenAlex, and the web. OpenAlex limited some searches, so a relevant paper may have been missed.
- **R1, R3, R4:** no OBM study found for or against.
- **R2:** practitioner advice agrees (Abernathy 2002 and 2012). In one field study, Bateman & Ludwig 2004, errors fell after they got their own goal and money, though they also fell somewhat at a warehouse without the program.
- **R5:** in Bateman & Ludwig 2004, people near a goal improved most and some far from it never reached it. Bucklin & Dickinson 2001 may bear on this rule but was dropped.
- **Lead:** Bucklin et al. 2022, "Pay-for-performance: Behavior-based recommendations from research and practice", [10.1080/01608061.2022.2047868](https://doi.org/10.1080/01608061.2022.2047868), looks like the most relevant recent OBM review. OpenAlex's copy of its abstract gives no findings, and no free full text was found.

### Why seven were dropped
Taylor & Francis and Wiley refuse automated readers. For five of the seven only OpenAlex's copy of the abstract could be read, which isn't the source. The other two, Felix & Riggs 1983 and Abernathy's twelve-organization study, had no readable text at all. To bring one back, a person opens its page in a browser and compares the abstract with its row in `evidence.md`. Griffin 2019 is the one most worth it.

### Free copies that weren't read
OpenAlex lists a free copy of Larkin 2014 at SSRN, of Christ 2016 at Brigham Young University and of Abernathy 2002 at the publisher. None could be opened without passing a check against automated readers, so those rows rest on the abstract. A person can open them in a browser.

### Checking the sources again
These open from the command line: PubMed (Shaw, Kim, Sturman, Barnett), `api.crossref.org/works/<doi>` (Sandvik, Garbers, Dulebohn, Sweins, Day, Lee, Kuhn, Ittner) and the free papers linked in `evidence.md`. APA PsycNet (Greenberg, Schaubroeck, Jenkins, Abernathy 2002), EconPapers (Larkin) and Brigham Young University's library (Christ) were read in a browser.
