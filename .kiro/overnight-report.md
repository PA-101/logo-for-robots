# Overnight report

Polish run on branch `overnight`, created from `main` at `47637fa` because the branch did not exist yet. Nothing was committed to or pushed to `main`.

## Item 1: one layout in the panel, graph and battery

- After a run on a bumper level, the arena, graph, battery and panel all show the same layout: the first failing layout, or the slowest layout when all pass. If that is not the layout that ran visibly, it is re-simulated instantly with telemetry and trail recording. The simulation is deterministic, so this matches a live run. The TELEMETRY and BATTERY headings get a "(layout B)" tag, and the shown chip is outlined.
- The all-layouts line now quotes the slowest layout, for example "PASS on all 3 layouts. Slowest, layout C: Reached the goal in 8.1 s with 78% battery left." The RESULT panel adds "Slowest layout: C."
- New pure helper `layoutToShow` with tests. `combineLayouts` and its existing tests are unchanged.
- Browser check on level 7: the fixed-distance program shows layout B everywhere (battery 0%, matching layout B's real run); the reference shows layout C, 8.1 s and 78%, matching the simulation. No page errors.
- Process note: two scratch files were first written to the system temp folder against the "nothing outside the repo" rule; they were deleted. Scratch work now lives in `.scratch/` inside the repo (excluded through `.git/info/exclude`, not `.gitignore`). `scripts/cdp.js` puts browser profiles in `LFR_TMP` when it is set, and deletes the profile on close.
- Tests: 315 pass. Commit `ed9ca9a`.

## Item 2: compact suggested-fix diff

- The coach diff shows only changed lines plus one line of context on each side. Other unchanged lines fold into a "N lines unchanged" row. New pure helper `diffWindow` with unit tests and a property test: no changed line is ever dropped, line order is kept, and every line is either shown or counted in a gap. `lineDiff` and its tests are unchanged.
- Browser check (`scripts/e2e-coach.js`): all three fixes still show their changed rows (1, 1 and 2), and each applied fix passes when re-run. On level 1 the comment and first line fold into "2 lines unchanged". No page errors.
- Tests: 318 pass. Commit `b2879a2`.

## Item 3: level 4 battery in a flatter region

- A 0.05 C scan from 2.6 to 4.6 C, at friction x0.9, x1.0 and x1.1, found two sudden jumps in the reference's charge use, not one: at x0.9 between 2.95 and 3.00 C (75.0% to 51.2%), and at x1.0 between 3.30 and 3.35 C (42.9% to 30.9%). The old value, 3.5 C, was only 0.15 C above the second jump.
- Changed level 4's battery from 3.5 to 4.0 C. Between 3.9 and 4.1 C, x0.9 charge use varies by at most 1.1 points within +-0.25 C, x1.0 is smooth (28.3 to 28.9%), and the nearest jump is 0.6 C away.
- At 4.0 C the reference uses 48.3% of the battery and 64.6% of the time at x0.9, 28.6% and 61.2% at x1.0, and 25.4% and 60.5% at x1.1. Full power runs flat at all three. Recorded in the design.md tuning log, and the level table is updated. This is a level value, not a physics constant.
- Tests: 318 pass. Commit `0f22173`.

## Item 4: flaky-test check

- Ran `node --test tests/` five times in a row with the TAP reporter and compared the results test by test. All five runs: 318 pass, 0 fail. No test failed in any run and no test changed result between runs. No change was needed.
- Slowest tests (min to max over the 5 runs): generator determinism over 150 seeds 6.7 to 9.1 s; coach on 10 generated levels 5.7 to 6.1 s; coach timing on chapter 3 2.6 to 3.2 s; coach golden results 2.3 to 2.5 s.
- Risk, not a failure: three tests assert spec performance budgets in wall-clock time (150 seeds generated in under 10 s, the coach on 10 generated levels under 15 s, the chapter 3 coach under 15 s). Here they have 2.4x to 4.6x headroom, but they could fail on a much slower machine. They are performance limits, not race conditions, and were left unchanged.
- Tests: 318 pass. Commit `6e6392b`.

## Item 5: relative paths

- All 10 references in index.html (`style.css` and the 9 scripts) are plain relative file names: no scheme, no leading slash, no `..`, no backslash, no query. Each matches a real file with exactly the same case. That matters because GitHub Pages is case-sensitive and Windows is not. index.html, style.css and ui.js contain no URLs and make no network requests.
- New `tests/paths.test.js` (3 tests) checks all of this. The page loading from a file path was exercised by this session's headless checks (items 1 and 2, over file://). Loading from https://pa-101.github.io/logo-for-robots/ can only be checked after the branch is merged; it was not checked here, as instructed.
- Tests: 321 pass. Commit `93c3730`.

## Item 6: no headless browsers left running

- At the end: 0 headless Chrome or Edge processes running. Checked by command line, for any process with `headless`.
- Every browser check tonight ran with `LFR_TMP` pointing inside the repo, and `scripts/cdp.js` deletes each profile on close. The scratch folder `.scratch/` was deleted.
- Found and left alone: 32 `lfr-chrome-*` profile folders in the system temp folder. All were last written by 19:01:30, before this branch's base commit (19:02:38), so they come from the earlier session's browser checks, before cdp.js deleted its profiles. They are outside the repo, so tonight's rules did not allow deleting them. They are safe to delete by hand: `%TEMP%\lfr-chrome-*`.

## Blocked

- Nothing blocked tonight.

## Summary

- Commits on `overnight`, oldest first: `ed9ca9a` (item 1), `b2879a2` (item 2), `0f22173` (item 3), `6e6392b` (item 4), `93c3730` (item 5), plus this report. `main` is unchanged at `47637fa`.
- Final test count: 321, all passing.

# Final run (branch overnight)

Start: `c37c4f7` on `overnight`, 363 tests. `origin/overnight` and `origin/main` are at `c53d678`, so the final polish commits are not pushed yet.

## Item 1: repo hygiene

- Untracked at the start: `.kiro/settings/mcp.json` and `.kiro/settings/permissions.yaml`. Nothing was modified.
- `.kiro/settings/mcp.json`:
  - It is valid JSON with the relative command `node tools/sim-mcp/server.js`, so it has no machine-specific path and needed no change.
  - Checked by starting the server exactly as the file says, from the repo root (`.scratch/mcpstart.js`). It answered `initialize` as `logo-for-robots-sim 1.0.0` and listed `list_levels, run_program, suggest_fix`.
  - Committed.
- `.kiro/settings/permissions.yaml`: not committed and not read. I added it to `.git/info/exclude`, which is local only, so it cannot be committed by accident.
- There is no `.gitignore` in the repo, so nothing ignores `.kiro`, `docs` or `tests`. `.scratch/` is excluded through `.git/info/exclude`.
- A search of tracked files for absolute paths (`C:\Users`, `/Users/`, `/home/`) found only a test fixture string in `tests/hooks.test.js` (`C:\proj\levels.js`). A search for tokens or keys found nothing.
- Added `docs/screenshots/hooks/README.md`. The screenshots themselves are added by hand.

- Item 1 commit: `06ac184` (363 tests). The push to `origin overnight` worked (`c53d678..06ac184`).

## Item 2: Watch demo

- A "Watch demo" button sits next to COMMANDS and Export code.
- The tour is plain data (`TOUR_STEPS` in `ui.js`), and each step calls an existing UI function:
  1. Load the level 1 starter: "A program with a small bug".
  2. RUN.
  3. The failure on the DIAGNOSIS tab.
  4. A click on the first cause, which puts the marker ring on the map.
  5. SUGGEST A FIX, with the dashed path.
  6. APPLY FIX.
  7. RUN.
  8. The pass on the TELEMETRY tab.
  9. "Fixed. Now try the ice levels."
- It plays at 4x and took 23.4 s in the browser check.
- Captions go in the guide line, the existing `aria-live` region, and never over the arena.
- While it plays:
  - the rest of the page is `inert`;
  - a capture-phase guard drops every other click, change, input and key event, including script-made ones;
  - storage is a read-only wrapper.
- Esc or the "Stop demo" button (the same button) cancels it. Afterwards the user's level, program text, tab and speed are restored.
- Tests:
  - `tests/demo.test.js` (6 tests): the order of actions, the captions, the estimate under 35 s with the real level 1 runs, the starter fails and the coach's fix passes, `readOnlyStore`, the button in the page.
  - `scripts/e2e-demo.js`, 12 of 12: (a) it finishes in under 35 s, the captions come in order, the page is inert while it plays, state is restored and storage is unchanged; (b) cancelling right away, with Esc mid-run, and during the coach step all restore state; (c) RUN, a level change, typing, RESET, speed, tabs and Ctrl+Enter during the tour change nothing, and the tour still finishes and restores.
  - `e2e-ux.js` 36 of 36 and `e2e-markers.js` 9 of 9 still pass.
- Looks wrong or limited: none found in testing. One limit: if the browser tab is hidden during the tour, animation frames stop, and a wait longer than 15 s ends the tour and restores the user's state.