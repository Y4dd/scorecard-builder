# Scorecard Builder

A browser tool that builds a weighted scorecard for a team and shows what each person would be paid under two bonus plans, before anyone's pay changes. It is for a manager whose team's bonus rests on one number. It is a static site with no server: everything entered stays in the user's browser. It follows industrial-organizational psychology and Organizational Behavior Management (OBM) evidence, listed in [`docs/evidence.md`](docs/evidence.md). MIT license.

**Which document wins:** [`docs/decisions/kickoff.md`](docs/decisions/kickoff.md) overrides the original specification wherever they differ. The specification is the product brief and isn't edited.

## Project config
Everything specific to this project is here. The rest of this file, the `main-agent` and `task-session` skills, the `reviewer` agent and the pre-push hook are generic. They read these keys by name, so a project fact never goes into them.

```yaml
name: Scorecard Builder
goal: a manager whose team's bonus rests on one number sees who would gain, who would lose and what it costs under a weighted scorecard, using the team's own past results, before anyone's pay changes
user: runs a team, comfortable with spreadsheets, new to scorecards; a first visit is 2 to 5 minutes
priorities: [the demo shows who gains and loses on opening, exact numbers with the working shown, live weight sliders, enter or import your own team, one-page printout]
stack: TypeScript 7.1.2, Vite 7.3.8, Preact 11.3.0, Papa Parse 5.7.2, Valibot 1.6.0; tests on node --test, Playwright 1.66.1, accessibility-checker-engine 4.0.36; Biome 2.6.12 (rationale in docs/architecture.md)
install: npm ci                               # also sets core.hooksPath to .githooks
check: npm run check                          # must be the npm script `check` (the pre-push hook runs it): typecheck, lint, format, unit tests, test:scripts
e2e: npm run e2e                              # Playwright in Chromium, Firefox and WebKit; set up in P0-T2
local_checks: the e2e specs the change touches, in all three engines
push: git push origin HEAD:main               # fast-forward only, never force; https remote with Git Credential Manager
deploy: none on push                          # the live demo on GitHub Pages changes only when the user approves a release (stop rule 5)
human_checks: whether the demo is clear in its first two minutes, whether it looks right, whether the words sound right, and one short test by one or two people who manage a team
simulated_input: fixture scenarios and CSV files loaded through the app's own storage and import code, with Playwright helpers that move sliders, type and pick files (built in P0-T6)
check_slot: { minutes_per_day: 15, days_per_week: 3 }
risky_paths: [src/logic/**, src/store/**, src/copy/**, index.html, .github/workflows/**, docs/evidence.md]
opus_work: UI, storage, printing, the content security policy, user-facing wording
hot_spots: [package.json, package-lock.json, index.html, src/types.ts, src/data/sampleScenario.ts, src/screens/Compare.tsx]
design_skill: impeccable
real_use: none                                # the no-tracking rule: feedback comes from the user, the testers and the feedback link
test_safety: never leave a browser or dev server running; write downloads and prints only to the test output folder; contact no outside site, apart from this project's own Pages address in the release check
```

### Hard rules
- **Nothing entered leaves the device:** no request carries names, pay or results. The built page makes no request to another origin: no analytics, no third-party script, font or image. Links out are plain links that carry nothing from the scenario.
- **Saved work is never lost silently:** a failed save shows an error; data that can't be read is kept under a separate key before anything is written; replacing or deleting work asks first.
- **"Models, doesn't decide":** the comparison and the printout always show the notice that the tool models options, and that the decision and any legal review belong to the organization. An e2e test asserts it.
- **Neutral about people:** gains and losses are shown as money. A reason names measures, results and plan rules, never a person's effort, attitude or worth.
- **Science claims come from [`docs/evidence.md`](docs/evidence.md):** the app states a finding only if its entry there is marked "checked", and links the source. It never says scorecards or bonuses are proven to improve performance. Limits the evidence doesn't set are labeled as this tool's conventions.
- **Exact numbers:** money is whole cents, the weight shown is the weight used, and every payout matches a hand calculation from the figures on screen, to the cent.
- **All user-facing text lives in `src/copy/`,** one file per screen or panel, so wording can be reviewed in one place.
- **Licenses:** dependencies must be MIT, Apache-2.0, BSD or ISC, and fonts may use the SIL Open Font License. Anything else needs a logged decision in `PLAN.md`.
- **Pure logic is pure and tested:** `src/logic/` has no screen, storage, network or clock access.
- **Never break user data:** changes to the saved format go through versioned migrations.
- Don't state unverified library, platform or research facts as true in code comments or docs. Verify them (Phase 0 records the findings).

### Environment
- **Development and hand checks:** one Windows 11 PC with Node 26.8.1 and npm 11.19.0 (verified). There is no Mac, iPhone or Android device.
- **Browsers:** current Chrome, Edge, Firefox and Safari. Playwright's WebKit stands in for Safari but isn't Safari; every release also opens its build in real Safari on GitHub's `macos-15` machines (P0-T3).
- **Screens:** desktop first. On a phone the sample comparison and the sliders must work; editing is designed for a laptop. Phones are tested by emulation only.
- **Print:** one page on US Letter and on A4 for ten people, tested in Chromium, Edge and Firefox (P0-T4). Printing from Safari is unchecked.
- **Hosting:** GitHub Pages under `/scorecard-builder/` (checked in P0-T5). No way to set response headers on Pages was found, so the data policy is a meta tag.
- **Storage:** Safari deletes a site's saved data after seven days of browser use without a visit, and all of an account's Pages projects share one origin's storage (both from vendor docs, see `docs/decisions/kickoff.md`).

## Before any work
1. Read [`PLAN.md`](PLAN.md): phase status, the decisions log and open questions. `npm run status` lists each phase's open tasks and the manual checks waiting. Older decisions are still in force: grep [`docs/decisions/`](docs/decisions/) and the phase files for what your task touches.
2. Run `npm run task <ID>`. It prints your phase's intro, your task's section and the sections it depends on. Take **one task ID** at a time.
3. Read [`docs/architecture.md`](docs/architecture.md) and [`docs/decisions/kickoff.md`](docs/decisions/kickoff.md) before writing code, and [`DESIGN.md`](DESIGN.md) only when the task designs UI.
4. **Phases are open to discussion.** If a task should change, propose it to the user first. Once agreed, the phase file changes and `PLAN.md`'s decisions log gets a dated line (a task session gives that line in its report). Don't silently diverge from the plan.
5. When a task is finished, mark its heading `[done YYYY-MM-DD]`. A task whose manual check hasn't happened yet is `[built YYYY-MM-DD, manual check pending]`, never `[done]`.

## Sessions
- The user's **Main Agent** session coordinates and follows the `main-agent` skill. It writes no product code, and it alone edits `PLAN.md`.
- Each task and each side job (a fix, a doc update) runs in a session with its own worktree and follows the `task-session` skill. It writes only its own phase-file section and its own `docs/manual-tests/` file.
- **Worker pool:** the app lets the Main Agent start sessions only while the user is at the desktop, so the user starts three worker sessions once a week and the Main Agent feeds them one task at a time by message. A worker rebases on `origin/main` before each task and treats earlier tasks as background.

## Working autonomously
The user wants to be in the loop as little as possible.
- **Commit and push to `main` without asking** once `check` and the `local_checks` pass and the `reviewer` agent's verdict is APPROVE. That includes the Main Agent's own changes, apart from its edits to `PLAN.md` and `docs/`. A push deploys nothing.
- **Coding style:** the smallest complete change, and a `shortcut: <limit>, <when to upgrade>` comment on every known limit.
- **Small choices are yours.** Decide implementation and reversible design choices, and record them in the task's `Built:` line.
- **Stop for the user only when:**
  1. a task should change what it delivers (rule 4 above);
  2. an action is destructive: force-push, rewriting history, deleting user data, or a storage change without a migration;
  3. a task appears in a waiting check's **blocks** list. Only that task waits;
  4. the reviewer's verdict is ESCALATE. Its question goes in `PLAN.md`'s Open questions with a recommended answer, and only that task waits;
  5. the live demo would change. Releasing it, or running any workflow that publishes to GitHub Pages, needs the user's yes for that release.
- **Manual checks never stop other work.** Building runs at most one phase ahead of the oldest waiting must-pass check (taste checks don't count). At that cap, workers take check-free work: the backlog, test fixes, pure logic, docs.

## Design
- **Design with the `impeccable` skill** whenever a task designs a component or screen, following `DESIGN.md`. A change to the theme itself is the user's call.
- **One design round per phase:** one Impeccable audit at the phase's end, as a task, yielding at most three fix tasks. Every other finding goes to [`docs/backlog.md`](docs/backlog.md).
- **Show new screens early:** a task that adds or reshapes a screen adds a taste step to its manual check.
- **Taste in one round:** when a result is a matter of taste, build 3–4 candidates selectable in the app and queue one audition step. The pick becomes the default and the rest are removed in the same task.

## Manual checks
- **Only `human_checks`.** Anything the simulated input (`simulated_input`) or an automated test can check is automated, never a manual check.
- **Scripts live in [`docs/manual-tests/`](docs/manual-tests/README.md)**, one file per waiting task (`P1-T1.md`), and the folder holds only waiting checks. Under its title each file has a **Queue** line that `npm run status` prints: `**Queue:** must-pass 1, 2 · taste 3 · blocks none · <where> · 6 min`. **Blocks** lists only task IDs whose code would change with a must-pass result, or "none".
- **Each script** has at most six steps and one setup line. For every step it says what a pass looks like *and* what a failure looks like. Steps are labelled **must-pass** (it works or it doesn't) or **taste** (a preference that becomes a default). Taste never blocks anything, and a taste-only script unanswered for 7 days ships its default.
- **A daily slot:** the user tests about `check_slot.minutes_per_day` a day. Before it, the Main Agent gives one run order across the waiting files, oldest must-pass first, sized to the slot.
- **Results are shorthand:** `P0-T6 pass`, `P0-T6 3 fail: <what happened>`, `P0-T6 taste: <choice>`.
  - **A pass** marks the task `[done …]`, records the result in the phase file and deletes the script.
  - **A failure** becomes the next task: reproduce it as an automated test first, then fix it.

## Commands
```sh
npm run status       # each phase's open tasks and the manual checks waiting
npm run task <ID>    # a task's brief: phase intro, its section, its dependencies
npm run check        # typecheck, lint, format, unit tests, script tests
npm run dev          # the app with live reload (from P0-T2)
npm run build        # the static site in dist/ (from P0-T2)
npm run e2e          # Playwright in three engines (from P0-T2)
```
**Local checks before a push:** `check` plus `local_checks`. `npm ci` sets `core.hooksPath` to `.githooks`, whose pre-push hook runs `check` (only `check_docs`, if it exists, for a docs-only push).

**Commits:** a subject of 72 characters at most (`P3-T2: <what it does>`), the detail in the body. Stage explicit paths, never `git add -A`.
