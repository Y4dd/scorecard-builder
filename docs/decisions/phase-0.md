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
