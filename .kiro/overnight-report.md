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
- Item 2 commit: `43d83b1` (369 tests). The push worked.

## Item 3: spec auditor

- Created `.kiro/agents/spec-auditor.md`. It uses the same format as `ux-reviewer.md`: `tools: ["read"]`, `includeMcpJson: false`, `includePowers: false`, and permission rules that deny `fs_write` and `shell`.
- Invoked once as a Kiro sub-agent from this IDE session, and it worked. Its report, with my check of each finding, is in `.kiro/spec-audit.md`.
- The agent listed 15 design-drift findings (C1 to C15) and 4 ticked tasks it doubted (D1 to D4). I checked every finding against the files:
  - Wrong: A3. A test already covers the coach's no-numbers branch.
  - Partly wrong: D1. Task 49 was done; the old status line in `docs/mcp-proof.md` is earlier transcript that I was told not to change.
  - True but not bugs: B6 and B7. The behavior is pinned by existing tests on purpose; the specs now describe it.
- **Bugs found by the spec audit: none.** No finding was a defect in the app's behavior, so no failing-first regression test was needed.
- **Tests added for audit gaps** (commit `ada0b21`, 372 tests):
  - A2: R2.7, steady speed falls with the charge, in proportion to the open-circuit voltage. Physics unchanged.
  - A1: R9.8, power in the TELEMETRY detail line, through a new pure helper `telemetryDetail`.
  - D3: task 42, Export enabling, through a new pure helper `exportState` tested against the parser. One source-text assertion was replaced by an equally strict one and logged in `.kiro/ux-report.md`.
- **Documentation drift fixed:**
  - requirements.md: R5.3, R8.8, R9.8, R12.8, R14.6 and R15.5 to R15.12 were updated, and R14.10, R15.15 and R16 were added. The scope line was clarified.
  - design.md: sections 6, 8, 11, 13, 14, 15 and 16 were updated, and sections 17 (as-built details) and 18 (Watch demo) were added.
  - tasks.md: task 38 now lists the five files the hook runs.
  - `docs/mcp-proof.md`: a one-line note at the top points to "Through Kiro".
- **Bigger than a doc fix, needs your decision:** `.kiro/steering/product.md` lists "saving" as out of scope, but the editor has remembered each level's program in localStorage since the UX run (a fix you asked for). I did not edit your steering file. Either keep the feature and reword the steering line, or remove the feature.
- D2 (the 1920x1080 zoom screenshots were not saved) is handled in item 7.
- Item 3 commits: `ff2ed26` (agent and report), `ada0b21` (tests, 372), `7ca3034` (docs) and `2fe841f` (corrects the audit date, which I had first written as 2026-11-25; the audit ran on 2026-11-29). All pushed.

## Item 4: soak test

- New script `scripts/e2e-soak.js`. It drives the real UI in headless Chrome at 1366x768, loading `index.html` from a file path. How to run it is in its header comment and in the README.
- Result: **55 of 55 checks passed**, about 11 minutes, no console errors. It checked:
  - loading from a file path;
  - all 9 reference programs pass (every layout on chapter 3);
  - all 9 starters fail, SUGGEST A FIX finds a fix, APPLY FIX, RUN, and it passes;
  - the reference programs of 25 random challenge seeds pass through the UI (rng 20261125: 42 52 107 34 11 66 148 73 137 48 143 67 46 126 116 93 142 150 83 76 18 127 125 132 141);
  - a rapid double-click on RUN gives one run;
  - Ctrl+Enter twice gives one run;
  - RESET mid-run;
  - a level change mid-run: the picker is disabled and JUMP TO is ignored, and a forced change event loads the new level cleanly;
  - a resize mid-run;
  - an empty program;
  - the 2000-command limit message;
  - localStorage that throws from the first script on a fresh load (the page loads, switches level, shows the starter and runs);
  - a hidden tab mid-run (the run pauses without errors).
- **Bugs found in the app: none**, so no regression test was needed.
- **Problems found in the script and environment, not in the app:**
  1. Seed 142's reference takes 579 simulated seconds (about 145 s of wall time at 4x), so a fixed 90 s wait timed out. The wait now follows each seed's own time limit.
  2. After the hidden-tab check, headless Chrome keeps the page hidden, so later runs never progress (the same limit as in the UX run). That check now runs last.
  3. Long commands in this agent's shell get interrupted with Ctrl+C after about a minute, and that killed a browser started from the same console. The soak and the test suite were then run in a separate hidden window and polled.
- **Looks wrong:** some ice seeds are very slow to watch. The slowest references take 682 simulated seconds (seed 144), 607 (123), 579 (142) and 513 (135), which is over 2 minutes even at 4x. This is not a bug: the time limits come from the budget rule. Shorter routes or a faster speed for long levels would be a new feature, so I did not change it.
- Test count: 372.
- Item 4 commit: `d59d2db` (372 tests). The push worked.

## Item 5: submission docs

- `README.md`: a "For judges (60 seconds)" section at the top with:
  - the live link and Watch demo;
  - three things to try, each checked in Node before writing it: the Grip and Power starter fails with 10 slips and the coach fixes it by adding `power 80`; Bumpers gives A PASS, B FAIL, C FAIL, and `until-bump` plus `back 15` passes all three; Challenge 150;
  - links to specs, steering, hooks, agents, `docs/mcp-proof.md` and the tests;
  - how to run the tests.
- `package.json`: only a `test` script (`node --test tests/`) and no dependencies. `npm test` passes: 372.
- New drafts:
  - `docs/kiro-writeup-draft.md`, with the eight requested headings. Powers are stated as not used, and Kiro Crew is a `[YOU:]` placeholder.
  - `docs/devpost-description-draft.md`;
  - `docs/devpost-checklist.md`, every field with a value or a `[YOU:]` placeholder;
  - `docs/video-script.md`, timed to 2:50, using run times measured from the simulator;
  - `docs/blog-notes.md`, bullets only, not a post.
- **Facts I corrected while writing:**
  1. I counted the tests at five old commits in temporary worktrees: `47637fa` 312, `ab51f10` 321, `c18c101` 339, `c53d678` 358, `c37c4f7` 363. `docs/kiro-writeup-notes.md` said 308 for the main build (308 was the count before the last task) and 357 after run 3. Both are corrected there.
  2. Seed 97 has 1 icy patch. A design example I wrote in item 3 said 2, and it was fixed before that commit.
  3. The visual audit has 16 states, not the 15 that `.kiro/ux-report.md` said (112 checked states divided by 7 configurations). Corrected.
- **Looks wrong:** at `ab51f10`, with three old suites running at once, "all 150 seeds generate in under 10 s" failed at 10,084 ms. The same wall-clock test is in today's suite. Generation alone takes about 4.2 s, and it has passed in every normal run, but it can fail on a heavily loaded machine. I did not change it, because raising the limit would weaken the test.
- Item 5 commits: `7aeaf0d` (README, package.json) and `2db0323` (docs). 372 tests. Pushed.

## Item 6: verify script

- New script `scripts/verify-submission.js`. Its pure checks are exported, and the file system and process wrapper is separate. It checks:
  - LICENSE;
  - `.kiro` exists and is not ignored (`git check-ignore`);
  - 2 agents with front matter;
  - 2 valid v1 hooks;
  - `mcp.json` is valid JSON with a server;
  - the README has the live link;
  - only relative script and style paths in `index.html`;
  - no http(s) URLs in the 11 app files;
  - 16 required docs;
  - no `[YOU:]` in the README (FAIL), and `[YOU:]` in `docs/` (WARN);
  - the full suite passes.
- `tests/verify-submission.test.js` (6 tests) runs the pure checks on good and bad inputs, and the real repository with the suite step off, so the test never starts the suite again.
- Result now: 11 PASS, 1 WARN (the `[YOU:]` placeholders in five docs, as expected), 0 FAIL. The suite step: 378 of 378.- Found by a test: the new test failed at once, because the README line describing the check contained the placeholder token itself. The line was reworded before committing.
- Test count: 378.

- Item 6 commit: `f59ae9a` (378 tests). Pushed.

## Item 7: final checks

- **Visual audit:** 16 states in 7 configurations: 1280x720, 1366x768 and 1920x1080 at 100%, and 1366x768 and 1920x1080 at 125% and 150%. Result: **0 issues in 112 states**, and no console errors. I also looked at the 1366x768 ready screen and the 1920x1080 150% slip failure by eye: Watch demo sits next to COMMANDS and Export code, and nothing is clipped. No fix was needed.
- **Screenshots:** `docs/screenshots/ux2/after/` was refreshed in all 7 configurations, which closes spec-audit D2 (the 1920x1080 125% and 150% shots were missing), as 256-colour PNGs. `docs/screenshots/ux2/README.md` was updated.
- **Full suite three times** (one after another, in a separate window):

  | Run | Tests | Pass | Fail | Duration |
  |---|---|---|---|---|
  | 1 | 378 | 376 | 2 | 77.8 s |
  | 2 | 378 | 376 | 2 | 77.1 s |
  | 3 | 378 | 376 | 2 | 77.2 s |

  - The same 2 tests failed each time, and both are wall-clock limits:
    - `tests/gen.coach.test.js` "the coach fixes a halved last leg on 10 generated levels ... in under 15 s": 15.96 s, 15.16 s, 15.41 s;
    - `tests/gen.property.test.js` "all 150 seeds generate in under 10 s": 14.5 s, 14.0 s, 13.8 s.
  - The results themselves did not vary: the coach's `tried` counts were identical in all three runs (5:28 20:49 35:70 ...), and every other test passed.
  - Cause: the machine slowed down. Earlier tonight the same code passed 378 of 378 in about 30 s, and 150 seeds took 4.2 s. During these runs 150 seeds took 11.7 s even outside the test runner, with the CPU 4% busy. The laptop is on battery (68 to 69%, discharging), and the CPU reports 2000 MHz. I did not change any power setting.
- **Blocked: committing item 7.** The rule is to commit only when the full suite passes, and those two timing tests cannot pass on this power state. Raising their limits would weaken them, so I did not. Two attempts (the three runs, then a check of the bare generation time a minute later) gave the same result.
  - The refreshed screenshots, `docs/screenshots/ux2/README.md` and this report are left **uncommitted** in the working tree.
  - To finish: plug in the laptop, run `node --test tests/`, and if it passes 378 of 378, commit these files.
- **Tag:** local tag `submission-candidate` on `f59ae9a`, the last commit whose full suite passed (378 of 378). It was not pushed.
- **Headless browsers left running:** 0, checked by command line (`remote-debugging-port`). The Chrome windows that are open are your own browser, and I did not touch them. The temporary worktrees used to recount old test totals were removed.

## Final summary

- **Items:**
  - 1 hygiene: `06ac184`;
  - 2 Watch demo: `43d83b1`;
  - 3 spec auditor: `ff2ed26`, `ada0b21`, `7ca3034`, `2fe841f`;
  - 4 soak: `d59d2db`;
  - 5 submission docs: `7aeaf0d`, `2db0323`;
  - 6 verify script: `f59ae9a`;
  - 7 checks done, but its commit is blocked (see above).
- **Pushed:** `origin/overnight` is at `f59ae9a`. `main` was not touched.
- **Tests:** 378 at `f59ae9a`, all passing when committed.
- **Kiro configuration in the repo:**
  - hooks: `run-tests-on-save.json` (fast subset) and `run-level-tests-on-save.json`;
  - agents: `ux-reviewer` and `spec-auditor`, both read-only;
  - `mcp.json` with a relative path.
- **Bugs found by tests in this run:** one, in my own README wording (it contained the placeholder token), caught by the new verify test before committing. No app bugs. **Found by the spec audit:** test gaps and documentation drift, no app bugs. **Found by the soak:** no app bugs, two script problems.
- **Looks wrong or needs your decision:**
  1. Two wall-clock tests fail on a slow machine (see above).
  2. `product.md` says saving is out of scope, but the editor remembers each level's program in browser storage.
  3. The slowest ice seeds take over 2 minutes even at 4x.
  4. The `[YOU:]` placeholders in five docs are yours to fill.
# Final close-out run (branch overnight)

Start: `0c0d5a1` on `overnight`, the same as `origin/overnight`, with a clean working tree. You had already committed and pushed the previous run's leftover files. The laptop is on AC (battery 100%, status 2).

## Item 1: steering sync (authorized by you)

- `.kiro/steering/product.md`: a new "Remembering work" paragraph says the app remembers the last level and each level's program in the browser's localStorage (R15.15). There are no accounts and no server, and storage is never required. The out-of-scope list now says "saving to files or a server" instead of "saving".
- `.kiro/steering/tech.md`: a new platform rule. `ui.js` keeps the last level and the programs in `localStorage` under keys starting with `lfr.`, through `createStore` (try/catch on every access). Storage is optional, and logic files never touch it.
- This settles the open point from the spec audit (B1). Full suite: 378 of 378, 31.7 s.
- Item 1 commit: `79dd3f6` (378 tests). Pushed.

## Item 2: machine-independent performance tests

- New helper `tests/perf-budget.js`.
  - Workload: 200 runs of level 4's reference program, timed as the fastest of 3 rounds.
  - Baseline: 214.4 ms. That is the fastest of three measurements in fresh processes on 2026-11-30 on AC power (274.7, 274.6 and 214.4 ms; Intel Core Ultra 7 255H, Node v26.13.1).
  - Rule: budget = original x max(1, measured / baseline), so it is never below 10 s or 15 s. Each test prints the ratio with `t.diagnostic`.
- Changed tests (logged in `.kiro/ux-report.md`): "150 seeds in 10 s", "the coach on 10 generated levels in 15 s" and "the chapter 3 coach in 15 s". New file `tests/perf-budget.test.js` tests the rule. The README has a new "Tests" heading with the explanation.
- Calibration check:
  - With the first 9 ms workload, the generation-to-workload ratio swung between 20 and 47 within one process. That was too noisy, so I made the workload about 20 times longer.
  - In fresh processes the ratio stayed between 19 and 27.5.
  - Inside the parallel suite the measured ratio is 1.4 to 1.8, because other test files use the CPU at the same time, and budgets scale with that. The tested work took 3.3 to 5.8 s against budgets of 15 to 27 s.
  - Calibration was stable enough, so the fallback (moving the tests to `tests/perf/`) was not needed.
- Full suite: 380 of 380 in two runs.
- **Looks wrong:** this machine's speed varies a lot even on AC. 150 seeds took 4.2 s earlier on 2026-11-29 and 7.4 s at the start of this run. That is why the baseline (214.4 ms) is slower than one earlier sample (187.6 ms). On a faster moment the ratio drops below 1 and the original budget applies.
- Item 2 commit: `42fabb1` (380 tests). Pushed.

## Item 3: Run instantly

- A "Run instantly" button next to RUN, with the shortcut Shift+Enter in the editor. It is listed in the COMMANDS popover ("Keys: ...") and in the README (the screen section and the keyboard table).
- How it works:
  - It calls the same `run()` as RUN, then steps the same `stepOnce()` (and so the same `recordStep` and `finishRun`) to the end within one call. The live run does those same steps a few per animation frame.
  - The simulation was not changed. Its own end conditions stop the run (goal, timeout, flat battery, program end, the 17 s until-bump limit); a step guard is only a safety net.
  - It is disabled while a run plays and during Watch demo.
- Refactor: `recordStep` moved, unchanged, from the browser-only part of `ui.js` to the pure part (it now takes the sim constants as an argument), so Node tests can use it. New pure helpers `recordRun` (all at once, or frame by frame) and `runSummary`.
- Tests: `tests/instant.test.js` (3 tests). Instant and live (`framePlan` frames with jitter at 0.5x to 4x) give identical results for:
  - all 9 reference programs on every layout;
  - all 9 starters on every layout;
  - 20 generated seeds;
  - a timeout;
  - an until-bump on an open floor that ends by its 15 s plus 2 s limit with a `bump_timeout` event.
  - Compared: status, reason, time, charge used, the full event list, trail, track, skid marks, telemetry samples and steps.
- Browser: `scripts/e2e-instant.js`, 12 of 12.
  - On level 1, ice level 4 and bumper level 7, the instant run shows the same verdict, status line, DIAGNOSIS text, chips, tab, guide line and arena pixels as a live run. For the pixel comparison the check pins `Date.now`, because the goal pulse and the stall blink are animated by the clock.
  - RESET, SUGGEST A FIX and APPLY FIX work afterwards, Shift+Enter works, and the button is disabled during Watch demo.
  - `e2e-ux.js` 36/36, `e2e-demo.js` 12/12 and `e2e-markers.js` 9/9 still pass.
- **Problems found by the browser check, not by tests:**
  1. The button was missing from the HTML at first, because my PowerShell edit passed `+` as an argument. The page failed to start, which the check caught by timing out.
  2. My first pixel comparison could not work, because of the clock-driven animations.
  3. My first coach step used a level 7 program the coach cannot fix ("NO FIX FOUND", as `e2e-coach.js` also expects), so it now uses level 1's starter.
- At 1366x768 the extra button moves SPEED to its own line, and the page still does not scroll.
- Full suite: 383 of 383.
- Item 3 commit: `8c60fa9` (383 tests). Pushed.

## Item 4: UX process doc

- New file `docs/ux-process.md`. It covers the first visual audit (91 of 98 states with issues, then 0), the 13-finding walkthrough, the UX redesign steps (audit 99 of 112, then 0), the `ux-reviewer` run with all 15 findings and which later polish commits fixed 8 of them, the 9 polish items (audit 105 of 112 false alarms, then 0), the spec auditor, the soak test and the later audits.
- It keeps bugs found by tests separate from problems found by scripts, screenshots and agents, points to `.kiro/ux-report.md` for the replaced assertions, and gives no hook-run counts.
- Full suite: 383 of 383.

- Item 4 commit: `8600bdc` (383 tests). Pushed.

## Item 5: doc refresh

- Measured now: 383 tests in 35 test files, 4 property-test files, the fast save-hook subset 282 tests in 2.7 s, 13 scripts in `scripts/`, and 4,823 lines in the 11 app files (`ui.js` 2004). The full suite takes 31.7 to 35 s on AC.
- Updated:
  - README: the judge section (a Run instantly line and the test count), the Tests section (the full-suite count and time, the fast-subset count) and the scripts list (`e2e-instant.js`);
  - `docs/video-script.md`: Run instantly at 0:36, and the closing line;
  - `docs/kiro-writeup-draft.md` and `docs/kiro-writeup-notes.md`: the fast subset is now 282 of 383, and the 383 total;
  - `docs/devpost-description-draft.md`: 383;
  - `docs/blog-notes.md`: 35 files and 383 tests, 13 scripts, the line counts, and a close-out timeline entry.
- Historical counts at named commits (312, 321, 339, 358, 363, 372) are left as they are, because they were recounted and are correct for those commits.
- `node scripts/verify-submission.js`: 11 PASS, 1 WARN (`[YOU:]` in five docs), 0 FAIL; suite 383 of 383.

- Item 5 commit: `f6281fb` (383 tests). Pushed.

## Item 6: final checks

- **Visual audit:** 16 states in 7 configurations, including the requested 1366x768 and 1920x1080 at 100% and 125%. Result: **0 issues in 112 states**, and no console errors. Nothing needed fixing. I looked at the 1366x768 125% ready screen by eye: Run instantly sits between RUN and RESET, and SPEED moves to the next line. The after screenshots in `docs/screenshots/ux2/after/` were refreshed (7 configurations, 256 colours), because the new button changed the page.
- **Full suite three times, on AC power** (battery 100%, status 2): 383 of 383 every time, in 34.8 s, 38.0 s and 34.1 s. The machine-speed ratios the budget tests printed were 1.09 to 1.55; inside the parallel suite the test files compete for the CPU. Nothing varied except the times.
- **`node scripts/verify-submission.js`:** 11 PASS, 1 WARN (`[YOU:]` placeholders in five docs, as expected), 0 FAIL; suite 383 of 383.
- **Tag:** the old local `submission-candidate` (on `f59ae9a`) was deleted and recreated on the final `overnight` commit.
- **Headless browsers left running:** 0, checked by command line (`remote-debugging-port`). The open Chrome windows are your own browser, and I did not touch them.

## Close-out summary

- Commits:
  - 1 steering sync: `79dd3f6`;
  - 2 machine-speed budgets: `42fabb1`;
  - 3 Run instantly: `8c60fa9`;
  - 4 UX process doc: `8600bdc`;
  - 5 doc refresh: `f6281fb`;
  - 6 final checks: this commit.
- Blocked: nothing.
- **Looks wrong:**
  1. This laptop's speed varies a lot even on AC. 150 seeds took 4.2 s on 2026-11-29 and 6.6 to 12 s during this run. That is why the timing budgets now scale.
  2. The goal pulse and the stall blink are animated by the clock, so two screenshots of the same state are never pixel-identical. The Run instantly check pins `Date.now` for that reason.
  3. The `[YOU:]` placeholders in five docs are still yours to fill in.
- Correction to the browser line above: the first check after commit `2688f0c` found one headless browser still running, with its profile in `.scratch/tmp`. It came from `.scratch/err.js`, a diagnostic script from item 3 whose launch timed out before it could close the browser. I stopped that browser and its child processes. Checked again: 0 headless browsers. The tag was moved to the commit that records this.

# Final polish and content run (branch overnight, 2026-11-30 to 2026-12-01)

Rollback tag `before-final-polish` on `78291ea`. Nothing was committed to `main`. The live site still serves `main` (`78291ea`), so none of this run's features are live until you merge `overnight` into `main`.

## Part A: defect hunt

Every suspect is in `.kiro/defect-log.md`. Each fix was reproduced first by a failing check.
- Fixed: D1 (`3e46456`), D2 (`388d7e3`), D3 (`c49d160`), D4 (`a672b3e`); D5 and D7 with B1 (`d4d0443`); D6 with B5 (`fafe717`); D8, D9, D10 in Part C (`c202307`).
- Not defects: N1 to N6. Deferred: L1 (`#level=c2.5` opens level 1), L2 (a huge stored program makes the gutter slow).

## Part B: enhancements

- B1 Watch demo on any level or seed (`d4d0443`): level 1 about 19 s, levels 4 and seed 75 about 28 s; runs over 40 s are shown at once with a caption.
- B2 Next level button after a pass (`38087df`). The pass state now opens DIAGNOSIS instead of TELEMETRY so the button is visible (logged in `.kiro/ux-report.md`).
- B3 "✓ passed" marks in the level picker and seed row (`739bae4`).
- B4 coach progress bar and Cancel (`47c1394`).
- B5 visual polish and reduced motion everywhere (`fafe717`).

## Part C: verification

- Visual audit at 1280x720, 1366x768 and 1920x1080 at 100, 125 and 150 percent: 0 of 112 states with issues. It now also checks that run states show the expected verdict and that select labels are not clipped. Both new checks found real problems (D8, D9), which were fixed.
- Browser scripts: e2e-ux 36/36 (1366x768) and 35/35 (1920x1080), e2e-levels and e2e-coach ok, e2e-markers 9/9, e2e-demo 28/28, e2e-instant 12/12, e2e-defects 9/9, e2e-polish 20/20, e2e-soak 55/55.
- The first soak run stalled at level 4 for 19 minutes, because a DevTools call never got a reply. When its browser was stopped it exited 0 with no summary (D10). After the fix it was rerun on its own: 55/55.
- Full suite three times, on battery (the laptop was unplugged during Part C): run 1 had 390 of 391 (the 150-seed generation budget, 17227 ms against a scaled 17213 ms; the suite took 82 s instead of the usual 30 to 35 s on AC), and runs 2 and 3 had 391 of 391. The budget was not changed.
- Save-hook subset: 282 tests, 5.6 to 5.9 s on battery.
- `node scripts/verify-submission.js`: 11 PASS, 1 WARN (`[YOU:]` placeholders left in docs, expected), 0 FAIL.
- Processes: no leftover headless browsers or scratch node processes from this run. Two node processes that are not ours were left alone: the OpenAI Codex host daemon (PID 8432) and `node tools/sim-mcp/server.js` (PID 10840, started by Kiro for MCP).

## Part D: content

`docs/devpost-final.md`: the fact-check table, the final texts and the `[YOU:]` list. One claim in the request did not hold: there is no "0.0001 sensitivity test". The compatibility test compares byte for byte.

## FINISH

- Tag `submission-candidate` moved to the commit "Add final Devpost content" (local tag only).
- `git push origin overnight` after Part C and D was blocked by a Kiro permission rule. `origin/overnight` is still at `fafe717` (B5), and the D8 to D10 fixes, the docs and `docs/devpost-final.md` are local only. Push them yourself.


# Final GUI and content run (branch overnight, 2026-12-01)

Rollback tag `before-gui-final` on `7827197`. Nothing was committed to `main`. All pushes to `origin/overnight` went through. Parts ran in order, except that the Part 5 browser checks ran before the Part 4 docs, so every number in the docs comes from the final code.

## Part 0: the Watch demo report

You reported that Watch demo goes back to level 1, demos it, then moves to level 2 and stops. `scripts/e2e-demo-levels.js` tested this in a fresh profile, sampling the selected level every 500 ms. It covered levels 2 to 9 and seeds 42 and 150 (with an Esc cancel each), plus Run instantly, APPLY and UNDO, a saved program after a reload, and pages opened with a level hash. The final caption "Fixed. Try the next level." never navigated. Result: 35 of 35 checks, 15 of 15 rows PASS, on the final code.

The report was not reproduced. It matches the code deployed before `d4d0443`: that tour always loaded level 1, and when it ended it restored your own level (for example level 2). The site served that code until `main` was merged at `7827197`, so the deployed site was most likely out of date when you tried it.

| level | start | during | end | result |
|---|---|---|---|---|
| level 2 | level 2 | same in 44 samples | level 2 (Esc: level 2) | PASS |
| level 3 | level 3 | same in 41 samples | level 3 (Esc: level 3) | PASS |
| level 4 | level 4 | same in 55 samples | level 4 (Esc: level 4) | PASS |
| level 5 | level 5 | same in 58 samples | level 5 (Esc: level 5) | PASS |
| level 6 | level 6 | same in 63 samples | level 6 (Esc: level 6) | PASS |
| level 7 | level 7 | same in 36 samples | level 7 (Esc: level 7) | PASS |
| level 8 | level 8 | same in 40 samples | level 8 (Esc: level 8) | PASS |
| level 9 | level 9 | same in 37 samples | level 9 (Esc: level 9) | PASS |
| challenge 42 | challenge 42 | same in 45 samples | challenge 42 (Esc: challenge 42) | PASS |
| challenge 150 | challenge 150 | same in 76 samples | challenge 150 (Esc: challenge 150) | PASS |
| level 4 after Run instantly | level 4 | same in 55 samples | level 4 | PASS |
| level 3 after APPLY and UNDO | level 3 | same in 41 samples | level 3 | PASS |
| level 6 with a saved program | level 6 | same in 63 samples | level 6 | PASS |
| level 8 opened with a level hash | level 8 | same in 40 samples | level 8 | PASS |
| challenge 42 opened with a level hash | challenge 42 | same in 45 samples | challenge 42 | PASS |

## Part 1: GUI (R17, spec and steering first)

- Chapter themes: accents by measured contrast (green 14.3:1, cyan 12.5:1, amber 10.4:1, violet 9.5:1 on the panel), on the borders, level title, RESULT heading (a failure keeps its red), arena frame and header badge. The header shows "Levels passed N/9". The level picker already grouped levels by chapter.
- Component cards: 7 mechanics, introduced on levels 1 (motors and battery), 4 (ice, power), 7 (bumper, layouts) and 9 (wall-ahead), and on every challenge seed until seen. Each has a banner with DISMISS, a card in a dialog with a code-drawn diagram, "Try this line" with UNDO, and COMPONENTS beside COMMANDS. Seen cards are kept in `lfr.seen` inside try/catch, plus a session list, so the banners work with storage blocked. Watch demo never shows a banner or marks a card seen.
- Arena: a chapter pattern only in the margin outside the maze (dots, plus signs, caution triangles, rings), never hatching. The shell glow follows the charge, the wheels glow amber while slipping (already true before), and the trail is brighter where the robot was faster.
- Pass celebration: a 1.2 s burst clipped to the goal zone, plus the existing glow on the RESULT verdict. Under reduced motion both are still.
- Fixes found while building, before committing: the banner separator lost its spaces; amber bars in the Bumpers margin looked like the skid-mark swatch, so they became triangles; COMPONENTS wrapped the left tools and the page scrolled 25 px at 1366x768, so the editor's height formula gives up 38 px. After committing, the full audit found the header wrapping at 1920x1080 and 125% zoom, so the tagline now hides below 1680 px. It also flagged the small card diagram under the arena's size rule, which was scoped. Both are logged in `.kiro/ux-report.md`.
- No changes to `sim.js`, the grammar, level maps, tuning, `gen.js` or the coach's ranking. One recording change: trail points now also store the speed `v`, which only the drawing reads.
- Tests: `tests/gui.test.js` (14 tests); `scripts/e2e-gui.js` (22 checks); the audit gains the margin-pattern and 1366x768 scroll checks and 2 states: 0 of 126. Screenshots: `docs/screenshots/gui-final/` (before from a worktree at the rollback tag, and after).

## Part 2: evidence

`tests/compat.sensitivity.test.js` replays golden run 0 (level 1, the reference program). With the battery capacity changed by 0.0001 C, the comparison fails. With the cruise duty changed by 0.0001, set through the exported constants object `sim.C` and put back afterwards, it fails too. `sim.js` was not edited. A control test shows the unchanged replay still matches.

## Part 3: gallery

`scripts/gallery.js` writes six images to `docs/screenshots/gallery/`, each from its own fresh profile at 1920x1080 and 100% zoom, with a README of captions. No image shows a "passed" mark from another run. Image 5 shows the mark that its own pass creates.

## Part 4: docs

The README, `docs/ux-process.md` (section 9) and `docs/video-script.md` (2:46: Watch demo on the current level, and click TELEMETRY on camera after the pass) are updated, and the drafts carry the new counts. `docs/devpost-final.md` was redone with a new fact-check. The old item i ("no 0.0001 sensitivity test") is now VERIFIED, because the test exists.

## Part 5: verification (laptop on AC power)

- Visual audit: 0 of 126.
- Browser scripts:
  - e2e-ux: 36/36 (1366x768) and 35/35 (1920x1080)
  - e2e-levels and e2e-coach: ok
  - e2e-markers: 9/9
  - e2e-demo: 28/28
  - e2e-instant: 12/12
  - e2e-defects: 9/9
  - e2e-polish: 20/20
  - e2e-demo-levels: 35/35
  - e2e-gui: 22/22
  - e2e-soak: 55/55
- Node checks: `check-export-compiles.js` (all 5 C++ samples compile with g++) and `check-levels.js` both ok.
- `verify-submission.js`: 11 PASS, 1 WARN (the `[YOU:]` placeholders in docs, expected), 0 FAIL.
- Full suite, three runs on AC: 408/408 each, about 26 s each.
- Save-hook subset: 282 tests, 2.5 to 2.6 s on AC.
- Tags: `submission-candidate` and `submission-final` are on the final commit.
