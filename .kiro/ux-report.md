# UX report

Branch `overnight`. I ran a first-time-judge walkthrough with a headless browser script at 1366x768 and 1920x1080, recorded the facts, and took screenshots. Before and after shots are in `docs/screenshots/ux/`. Each finding below lists what happened, a severity and the planned fix. The fix results are added under each finding afterwards.

Severity: **High** means a judge gets lost or loses work. **Medium** means confusing, or it breaks a stated requirement. **Low** means polish.

## Findings (written before fixing)

| ID | Severity | What happened | Planned fix |
|---|---|---|---|
| UX-01 | High | First screen: the only text near RUN is the button itself. Nothing says "edit the program, then press RUN" or mentions Ctrl+Enter. (The starter program does pass on the first click: "PASS: Reached the goal in 5.9 s".) | Add a one-line instruction under RUN / RESET: "Edit the program, then press RUN (or Ctrl+Enter)." |
| UX-02 | High | Switching level keeps the previous level's program. After a run of `forward 50` on level 1, switching to level 7 left `forward 50` in the editor. | Each level gets a starter: comment lines with its title and objective. A program typed on a level is remembered for that level (UX-13). |
| UX-03 | High | After APPLY FIX the old FAIL status, panel and arena stay on screen, so it looks like the fix failed. There is no way back to the previous program. | Apply clears the old result (like Reset) and shows "Fix applied to line N. Press RUN to try it." with an UNDO button that restores the previous program. |
| UX-04 | Medium | While running, the editor is read-only, but the message under it still says "3 commands ready." Nothing explains the lock. | While running, the message says "The editor is locked while the robot runs. Press RESET to stop and edit." |
| UX-05 | Medium | Jump-to buttons have no active state. After clicking GRIP AND POWER nothing shows which chapter you are in. | Mark the button for the current level's chapter (or challenge seed) with an active style and `aria-pressed`. |
| UX-06 | Medium | Export dialog: Tab moves from COPY to CLOSE to the code box, and then out of the dialog to the page. Esc closes it and focus returns to the opener (that part works). | Keep Tab and Shift+Tab inside the dialog while it is open. |
| UX-07 | Medium | An empty editor then RUN shows "Nothing to run ..." with the status "PROGRAM ERROR. Fix the line shown on the left." There is no line to fix. | For "nothing to run", the status says "NOTHING TO RUN. Type a command, for example forward 50." |
| UX-08 | Medium | Challenge seed: empty, "abc", 0 and -3 silently become seed 1, 151 becomes 150, and 2.5 becomes 3. No feedback is shown. PREV at 1 wraps to 150 and NEXT at 150 wraps to 1, with nothing saying so. | When the typed seed was not a whole number from 1 to 150, show "Seeds go from 1 to 150, so this is seed N." Keep the wrap-around, and say it in the PREV and NEXT button titles. |
| UX-09 | Medium | "Layout A/B/C" is never explained before a run. On level 7 the objective box does not say a program must pass three layouts. | On multi-layout levels the objective box adds "This level has 3 layouts (A, B, C) with different lengths. Your program must pass all of them." |
| UX-10 | Medium | Persistence: nothing is stored (localStorage is empty after editing and switching levels). A reload loses the work. | Remember the program per level and the last level in localStorage, always inside try/catch, so blocked storage never breaks the page. |
| UX-11 | Low | The editor textarea has `outline: none`. Its focus shows only as a border colour change, which is weak next to the clear rings on buttons. | Add a visible focus ring on the editor box (`:focus-within` outline). |
| UX-12 | Low | Units: the panel speaks of "C" (coulombs) while the battery gauge shows % and V. "C" is never explained. | Add a units line to the COMMANDS help: "Units: cm, degrees, seconds; battery charge in C (coulombs)." |
| UX-13 | Low | Edge states not yet checked by the walkthrough: resizing the window mid-run, and the tab hidden mid-run. | Check with a browser script. Fix only if something breaks. |

### Checked and fine (no fix planned)

- Ctrl+Enter in the editor runs the program.
- Tab order follows the page: jump-to, editor, run controls, speed, export, help, level picker, hint.
- Buttons, summaries and the select show focus rings.
- Reset works while running.
- The active speed button is filled.
- A parse error shows next to the editor and marks the gutter line in red.
- The 2000-command limit message is clear.
- Suggest a fix appears only after a failure.
- Copy gives "Copied to the clipboard." (or the select-and-Ctrl+C fallback).
- Results have `aria-live`.
- Pass and fail always carry the words PASS and FAIL, not colour alone.
- Inputs have labels.
- Text contrast is already at least 7:1 (Part 4 audit).
- The result panel has no scroll area of its own, so "scroll resets to top" does not apply.
- No console errors in any step.

## Fixes

All 13 findings were fixed in one commit, in severity order. Each is checked by unit tests for the pure helpers in `tests/ui.test.js` and by `scripts/e2e-ux.js` for the flows. That script ran 25 checks at both 1366x768 and 1920x1080, and all 25 passed at both sizes. `scripts/e2e-levels.js`, `scripts/e2e-coach.js` and `scripts/audit.js --quick` (0 issues in 28 states) still pass. Screenshots are in `docs/screenshots/ux/before/` and `docs/screenshots/ux/after/`.

| ID | Fix | Checked by |
|---|---|---|
| UX-01 | "Edit the program, then press RUN (or Ctrl+Enter)." under RUN / RESET | page test, e2e "instruction near RUN" |
| UX-02 | Level switch saves the old program, then loads the remembered program or a starter (title and goal as comments). Comment-only starters never run a hidden solution. Level 1 keeps the passing example. | `starterProgram` tests, e2e "switch" checks |
| UX-03 | APPLY FIX resets the old result, puts the fix in the editor and shows "Fix applied to line N. Press RUN to try it." with UNDO, which restores the previous program | e2e "apply" and "undo" |
| UX-04 | While running: "N commands running. The editor is locked while the robot runs; press RESET to stop and edit." While the coach searches, a matching message. Both clear when it ends. | e2e "lock is explained", "lock message cleared" |
| UX-05 | The jump-to button for the current chapter or seed is filled and has `aria-pressed="true"` | `jumpActiveIndex` tests, e2e "jump-to" |
| UX-06 | Tab and Shift+Tab wrap inside the export dialog. Esc closes it and focus returns to EXPORT. | e2e "dialog" checks |
| UX-07 | An empty or comment-only program gives "NOTHING TO RUN. Type a command, for example forward 50." | `parseErrorStatus` tests, e2e "empty program" |
| UX-08 | Invalid seeds show "Seeds go from 1 to 150, so this is seed N." The PREV and NEXT titles say they wrap around. | `seedInput` tests, e2e "seed" checks |
| UX-09 | Multi-layout levels say "This level has 3 layouts (A, B, C) with different lengths. Your program must pass all of them." before the run | `layoutNote` tests, e2e "layouts explained" |
| UX-10 | Programs per level and the last level are saved in localStorage through `createStore`. Every access is in try/catch. | `createStore` tests (missing, throwing and full storage), e2e "reload" and "blocked storage" |
| UX-11 | The editor box shows a 2 px focus ring | screenshots |
| UX-12 | The COMMANDS help has a units line (cm, degrees, seconds, C = coulombs) and a keys line (Ctrl+Enter, Esc) | page test |
| UX-13 | Resizing mid-run: the run finishes with the normal result and the canvas follows the new width (no fix needed). Hiding the page mid-run: the run pauses with no errors and the clock does not jump (no fix needed). | e2e "resize mid-run", "hidden mid-run" |

### Not fully verified

- UX-13, resuming a hidden tab: in headless Chrome the page stays `hidden` after it is frozen and resumed, so the script could not check that a run continues once the tab is visible again. This rests on `requestAnimationFrame` resuming and on the 0.25 s per-frame cap in `framePlan`, which a unit test covers.

### Still looks off

- In the 330 px editor column, long starter comment lines run past the visible width. The editor scrolls sideways, and the same title and objective are shown in full above the arena.
- A starter is comment-only, so pressing RUN on a fresh level 2 to 9 says "NOTHING TO RUN". That is honest, but a judge has to type something or use a JUMP TO button, which loads a runnable starter.

## Part B: hardware alignment

- **B1, MicroPython target:** `toMicroPython` and `exportTo(target, ...)` in `export.js`, plus a LANGUAGE selector (C++ or MicroPython) in the export dialog.
  - The MicroPython code makes the same assumptions as the C++ export, which has not changed. It drives two motors through a motor-driver board, with one PWM pin and one direction pin per motor.
  - The pin numbers (`LEFT_PWM_PIN` and the others) are marked constants, and the timing comes from the same simulator-derived constants.
  - `if wall-ahead` calls a placeholder `read_distance_cm()` function.
  - The header says the code is uncalibrated, uses dead reckoning with no encoders, and must be tuned on a real robot.
  - Tests in `tests/export.micropython.test.js`, 9 in total:
    - fixed expected outputs for the 5 samples, in `tests/fixtures/export-py/`;
    - a property test showing it never throws on 400 random valid programs, with one commented line per command;
    - no throws on odd input, and no brand names;
    - with Python 3 installed (it is on this machine, so these ran): `py_compile` of all 5 samples, and each sample run end to end under CPython with stand-in `machine` and `time` modules. Both passed.
- **B2, hardware notes:** a collapsible "HARDWARE NOTES" section in the export dialog. It covers what the code assumes, what to calibrate (cm per second at power 100, turn degrees per second, battery sag, the distance sensor), and what real robots add (gearbox friction and dead band, encoder noise, sensor noise, motor heating, battery resistance).
- No brand or vendor names in the UI or the exported code; the existing brand test covers `index.html`, `ui.js` and `export.js`.
- With the notes open the dialog is taller than the window at 1366x768, so it scrolls.

## Part C: docs

- README: export targets (C++ and MicroPython, the language selector, hardware notes), APPLY FIX with UNDO, a keyboard table, per-level memory, and the honest limits of both exports (not run on a real robot).
- docs/kiro-writeup-notes.md: both overnight runs, what each found, and which findings came from tests versus scripts or screenshots (no app bugs were found by tests in either run). Hook-triggered count: 0 observed in any session.

## Blocked

- Nothing blocked. One check is only partly verified: resuming a hidden tab (UX-13), because headless Chrome keeps the page hidden after freeze and resume.

# UX redesign run (branch overnight)

## Step 1: verified claims

- 1a TRUE. The readout's "slip no" came from the current wheel state, so after a run with slips it read "no" at the end.
- 1b TRUE. Patch counts in the title disagreed with the contiguous slick stretches on the map on 61 of 150 seeds (seed 58 said 2, the map has 1, because two adjacent slick segments merge into one stretch). All 150 objectives said "corridor", including those with turns.
- 1c TRUE. Levels 2 to 9 started with comment-only starters, so the first Run had nothing to run.

## Step 1: changes

- Task 39: one status line under the arena, `t X s | WORD | slips so far: N` (`statusStrip`). WORD is READY, RUNNING, SLIPPING, STALLED, GOAL, OUT OF BATTERY, TIMEOUT or STOPPED. The second readout (`#readout`) is gone. The PASS/FAIL sentence now heads the result panel, and parse-error headlines sit above the line-numbered errors.
- Task 40: patches are counted from the map (contiguous `o` stretches from S to G), length from the reference `forward` lines, turns from its `left 90` / `right 90` lines. Objectives say "Follow a winding path of X m to the goal." when there are turns, and "Drive down a straight X m corridor to the goal." otherwise. The arena legend says "ice" (grip below 0.2), "slick floor", or nothing when the level has neither, and ice is hatched lighter. A new 150-seed test walks each map independently and checks every number in the title, objective and facts.

- Task 41: every level, 1 to 9 and all 150 seeds, loads a runnable starter: `; starter: has a small bug`, the title, the goal, then the reference program with its last numeric command reduced (distances and waits halved, turns minus 45 degrees, then a quarter, then 1). On seeds 107 and 132 the robot reaches the goal before the last command runs, so no reduction of that command fails; there the command before it is reduced instead. Tests: levels 1 to 9 parse, fail on the first Run, change their last number, and are fixed by the coach on every layout; all 150 seeds get a failing starter; 14 sampled seeds (including 107, 132 and the slowest ice seed, 135) are fixed by the coach. The coach check on all 150 seeds would take about 9 minutes, so it is sampled; it sits in `tests/starters-coach.test.js` so it runs in parallel. The suite now takes about 45 s instead of 16 s.

## Step 2: three zones

- Tasks 42-45. Left: guide line, editor, RUN, RESET and speed on one row, messages, then COMMANDS (a popover: Esc or a click outside closes it, focus returns to the button) and a secondary "Export code" button. Export is enabled whenever the program parses and stays enabled while running. Center: one header bar with LEVEL and, for Challenge, SEED with PREV and NEXT; then title, objective, collapsible hint, arena, legend, status line. Right: DIAGNOSIS and TELEMETRY tabs (`role="tab"`, arrow keys). TELEMETRY is selected when a run starts and on a pass, DIAGNOSIS on a failure. Before the first run DIAGNOSIS shows "1. Write a program. 2. Press RUN. 3. If it fails, read the diagnosis."
- Guide line texts come from `guideText`. The old messages "N commands running. The editor is locked..." and "The editor is locked while the coach tries changes" were instruction text competing with the guide line, so they are gone; "Fix applied to line N." keeps UNDO but drops "Press RUN to try it."
- JUMP TO moved into the page header next to the title, with labels "Basics 1-3", "Grip and Power 4-6", "Bumpers 7-9", "Challenge 75", "Challenge 150" and a tooltip on each. The tagline is hidden below 1440 px so the header stays one line.
- Fit: at a 1366x768 browser window (673 px of viewport in headless Chrome) the page does not scroll; a browser check asserts it. The right panel scrolls inside itself. Below 1000 px wide (150% zoom on a 1366 px screen) the right zone moves under the other two.
- Checked: `scripts/e2e-ux.js` 30 of 30 at 1366x768 and 29 of 29 at 1920x1080; `e2e-levels.js` and `e2e-coach.js` give the same results as before, with no page errors.

## Step 3: diagnosis on the map

- Task 46: trail points now carry `t`, and a separate full-run track (every 3rd step, never trimmed) feeds `positionAt(trail, t)`. Each cause in DIAGNOSIS is a button; clicking it draws a two-line ring at the robot's position at that time (red, amber for slips). The time label ("STALL at 4.5 s") is a legend entry under the arena, because the design rules forbid canvas text over the maze; this is the one place I placed the label differently from "a ring with a time label" on the map. A slip cause also shows ASKED and GRIP bars on one scale with "asked for X N, grip limit Y N", from the same peak slip event the explanation quotes (`slipBar`).
- Task 47: after SUGGEST A FIX finds a fix, the suggested program is re-simulated with trail recording (`simulateRecorded`, simulator untouched) and drawn as a dashed light-green path, with a "suggested path" legend entry. It is cleared on APPLY FIX, UNDO, RESET, a new run and a level change. APPLY FIX and UNDO are unchanged.
- Tests: `positionAt` interpolation, clamping, empty and bad input; on a real stall it is within 1 cm of the simulated position; `slipBar` text equals the explanation's numbers. Browser: `scripts/e2e-markers.js`, 9 of 9 (ring pixels appear on click and go on RESET, legend text matches the cause time, slip bar numbers, ghost pixels before APPLY FIX and gone after, no page scroll with a long diagnosis at 1366x768).

## Step 4: visual audit

- `scripts/audit.js` now covers the commands popover, a clicked cause marker and level 8 (bumper). It also flags vertical page scroll at windows 1300 px and wider, and skips canvases inside a hidden tab. That last one is a false alarm I removed from the audit: the graph is 0x0 only while TELEMETRY is not the selected tab. 16 states x 7 window configurations; contrast is checked at 7:1, stricter than the 4.5:1 asked for.
- Before (commit 09da587, with that commit's own audit): 0 issues in 98 states. First after-run: 99 of 112 states had issues. Fixed:
  1. False alarm on the hidden graph canvas (audit fix above).
  2. The commands popover was wider than the left column: it is now as wide as the column.
  3. Vertical page scroll at 1366x768 on level 7 (layout chips, 18 px over). The arena minimum height went from 300 to 270 px.
  4. Vertical page scroll at 1920x1080 (2 px) and 1920x1080 at 125% zoom (5 px). Body padding is now the same at every width, and the arena reserves exactly the bottom padding and borders.
- Final audit: 0 issues in 112 states, and no console errors.
- Found by looking at screenshots, not by the audit:
  1. On Challenge levels SEED, PREV and NEXT wrapped onto a second header row at 1366 px. I shortened the picker entry to "Challenge 1-150" and narrowed the picker and seed field, so the row fits (540 of 544 px). A browser check now asserts one row. It still wraps at 125% zoom.
  2. The first PNG size reduction (128 colours, median cut) turned amber into red in the images, so warnings looked like failures. I redid it with 256 colours (fast octree), which keeps amber.
- Screenshots: `docs/screenshots/ux2/before/` and `after/`, 4 configurations each, 7.3 MB.

## Step 5: MCP through Kiro

- Task 49: the three sim-mcp tools were available in this session, so I called `list_levels`, `run_program` (level 1, `forward 200 / right 90 / forward 100`) and `suggest_fix` (level 1, `forward 200 / right 90 / forward 50`). None failed. The exact arguments and raw outputs are appended to `docs/mcp-proof.md` under "Through Kiro", dated 2026-11-25; the earlier sections are unchanged (the diff only adds lines). For `list_levels`, only whitespace was compacted.
- `docs/kiro-writeup-notes.md` no longer states any number of hooks firing. It now has the sentence asked for: "the IDE chat shows 'N hooks triggered' on agent edits; screenshots are in docs/screenshots/hooks/".
- **Open item:** `docs/screenshots/hooks/` does not exist in the repository yet, so the screenshots that sentence points to still need to be added.

## Step 6 and the end-of-run review

- Task 50:
  - The README covers the three zones, the tabs, a quick-start line, starters, level text from the map, cause markers, the slip bar, the suggested path, the new keys, and MCP through Kiro.
  - `docs/kiro-writeup-notes.md` has a run-3 section. It keeps bugs found by tests (none) separate from problems found by scripts and by screenshots.
- ux-reviewer, run once: 15 findings, saved with a response to each in `.kiro/ux-review.md`. It reported reading 7 of the 1366x768 screenshots, not all of them.
  - Fixed its one HIGH finding: after a failure, the status word said OUT OF BATTERY while DIAGNOSIS said the root cause was a stall. The word now follows the root cause, with a test.
  - Not changed: findings that contradict what was asked for (the three first-run lines, the JUMP TO bar, the fixed guide texts, the slip caption). The rest are logged there as follow-ups.
- Late fix to my own spec: task 39 said the detail readout moves to TELEMETRY, but I had only removed it. TELEMETRY now has a detail line (speed, current, sensor, power, bumper), with a page test and a browser check.
- Final numbers:
  - 358 unit tests pass.
  - `e2e-ux.js` 32 of 32 at 1366x768.
  - `e2e-markers.js` 9 of 9.
  - Audit: 0 issues in 112 states.

## Blocked

- **git push.** A Kiro permission rule blocked `git push origin overnight` every time ("pushes ... to a shared/remote repository"). Combining it with a commit was blocked too. I did not try to get around it. Every task is committed locally on `overnight`, but `origin/overnight` is still at `09da587`, so you need to push.
- **Hook screenshots.** `docs/screenshots/hooks/` does not exist yet, although the write-up sentence points to it.

## Test assertions replaced (requirement changes, not weakened)

| File | Old assertion | New assertion | Reason |
|---|---|---|---|
| tests/objectives.test.js | objective includes "X m corridor" | objective equals the exact winding-path or straight-corridor sentence with X | R15.3: a route with turns is not a corridor |
| tests/ui.test.js | page has `id="readout"` | page has `id="legend-floor"` and has no `id="readout"` | R15.2: one status line, no second readout |
| tests/ui.test.js | level 1 starter equals the passing example; levels 2, 4, 7, 9 starters are comment-only and do not parse | level 1 starter equals the exact buggy text; levels 2, 4, 7, 9 starters begin with "; starter: has a small bug", parse, and fail on at least one layout | R15.5: every level loads with a runnable starter that fails |
| scripts/e2e-ux.js | first run of the starter passes; level 7 starter begins "; Level 7" | first run fails; level 7 starter begins with the bug comment line and contains code | R15.5 |
| tests/ui.test.js | grid is `330px minmax(640px, 1fr) 380px` | grid is `minmax(270px, 320px) minmax(360px, 1fr) minmax(300px, 400px)` and no zone moves below 1440 px | R15.6-R15.8 three zones |
| tests/ui.test.js | `<details class="help">` lists every command | the COMMANDS button (aria-expanded, aria-controls) opens a hidden popover that lists every command; every example parses; the accordion is gone | R15.6 popover |
| tests/ui.test.js | button text "EXPORT TO MICROCONTROLLER CODE" | secondary "Export code" button in the left zone under the editor | R15.6 |
| tests/ui.test.js | shortcut labels BASICS ... CHALLENGE 150 | labels "Basics 1-3" ... "Challenge 150", each with a tooltip | R15.10 |
| tests/ui.test.js | `<h2>TELEMETRY` heading with the layout tag | TELEMETRY tab button with the layout tag | R15.8 tabs |
| tests/ui.test.js | instruction paragraph just after RESET | guide line with the exact ready text just above the editor; no instruction paragraph | R15.9 one guide line |
| scripts/e2e-ux.js | instruction text; lock message while running; jump label BUMPERS | guide line texts per state, tab per state, editor read-only with Export enabled while running; "Bumpers 7-9" with tooltips; new checks for tabs, popover, Export enabling, and no page scroll at 1366x768 | R15.6-R15.10 |
| scripts/e2e-ux.js, e2e-levels.js, e2e-coach.js | read PASS/FAIL from `#status` text | read it from `#status` `data-verdict`; READY checks match the new status line exactly | the status line no longer carries the verdict sentence |

# Final polish run (branch overnight)

## Item 1: units

- User-facing distances are in cm, like the language:
  - "The program finished 51 cm short of the goal.";
  - "Time ran out at the 12 s limit, 224 cm from the goal.";
  - "The closest ended 105 cm from the goal";
  - generated objectives such as "Follow a winding path of 1400 cm to the goal.";
  - the TELEMETRY sensor reading.
- User-facing battery figures are percentages:
  - "The battery ran flat at 7.1 s after using 100% of its charge.";
  - the coach's "after using 15% of the battery." and "using 16% of the battery.";
  - the commands list says "The battery is shown as a percentage of a full charge."
- Coulombs remain only in the README limitations, the MCP JSON fields (`charge_used_c`, `capacity_c`), the event log and the exported code comments.
- Speed stays in m/s, because it is a speed, not a distance.
- A new sweep test checks explanations, coach texts, objectives, hints, starters and generated text for metres and coulombs.

| File | Old assertion | New assertion | Reason |
|---|---|---|---|
| tests/explain.test.js | battery-flat text includes "3.00 C" | text equals "The battery ran flat at 7.1 s after using 100% of its charge. With no power the motors stop." and has no C unit | item 1 |
| tests/explain.test.js | timeout text includes "2.24 m" | text equals "Time ran out at the 12 s limit, 224 cm from the goal." | item 1 |
| tests/explain.test.js | text equals "...0.62 m short of the goal." | text equals "...62 cm short of the goal." | item 1 |
| tests/explain.test.js | battery cause includes fmt(charge_used) + " C" | the event's charge_used equals the level capacity, and the text says "after using 100% of its charge" | item 1 |
| tests/coach.test.js | Before and After lines with "X C" and "X C of 3.00 C (P%)" | the exact Before and After lines with the percentage computed from the same run, plus capacity = 3 | item 1 |
| tests/coach.test.js | "closest ended \d+.\d\d m" | "closest ended \d+ cm", and no metres anywhere in the message | item 1 |
| tests/compat.test.js | whole coach result byte-identical to the golden fixture | every field except the explanation still byte-identical. The explanation equals the recorded text after a fixed unit conversion (written out in the test), and the recorded coulomb figure must still equal a fresh run. The fixture is not regenerated. | item 1; the fixture must not be regenerated |
| tests/objectives.test.js, tests/ux2.test.js | objective length in metres | the same exact sentence with the length in cm | item 1 |
| tests/ui.test.js | units line names "C (coulombs)" | the exact new units line, and no coulombs on the page outside the export dialog | item 1 |
## Item 2: one headline

- DIAGNOSIS shows the headline once, for example "FAIL: Stopped short of the goal (at 5.8 s)".
- A single cause appears without a number or tag.
- With more than one cause, the tags read "ROOT CAUSE at T s" and "ALSO at T s". "LIKELY ROOT CAUSE" is gone.

| File | Old assertion | New assertion | Reason |
|---|---|---|---|
| tests/ui.test.js | status line starts with "FAIL: <title> " and includes "root cause, at T s" | status line equals "FAIL: <title> (at T s)" exactly | item 2 |
| tests/ui.test.js | first cause tag equals "LIKELY ROOT CAUSE at T s" | with several causes, tags equal "ROOT CAUSE at T s" and "ALSO at T s" exactly; a single cause has an empty tag; "LIKELY" appears nowhere | item 2 |
## Item 3: no list before the first run

- Before the first run, DIAGNOSIS says only "No run yet."; the guide line above the editor is the only instruction.

| File | Old assertion | New assertion | Reason |
|---|---|---|---|
| tests/ux2.test.js | the DIAGNOSIS panel lists "Write a program.", "Press RUN.", "If it fails, read the diagnosis." | the panel has exactly `<p id="first-steps" class="first-steps">No run yet.</p>` and no list items or instruction words | item 3 |
| scripts/e2e-ux.js | first screen shows the three lines | first screen shows exactly "No run yet."; the TELEMETRY detail check now expects the sensor reading in cm (item 1) | items 1 and 3 |
## Item 4: guide line around the coach

- When SUGGEST A FIX has found a fix, the guide line says "Check the dashed path, then press APPLY FIX."
- After APPLY FIX it says "Fix applied. Press RUN." until the next run, RESET, UNDO or a level change.
- If the coach finds no fix, the failure text stays.
- Tests: `guideText('fix')` and `guideText('applied')` exactly; two new browser checks (`e2e-ux.js`, 34 of 34). No assertion was replaced.
## Item 5: starter comments fit the editor

- Starter comments wrap at 36 characters, "; " included, using a new pure helper, `wrapComment`.
  - This covers the level starters, all 150 seeds, the JUMP TO starters and the level 1 example.
  - The first line stays "; starter: has a small bug".
- The editor used to show only 24 characters at 1366x768, so a 36-character line would still have been cut off.
  - The left column is now sized in ch: `calc(36ch + 3.2em + 64px)`, which is 36 characters plus the gutter, padding and a vertical scrollbar.
  - To keep the arena usable, the right column's maximum went from 400 to 340 px.
  - The right zone moves below at 1180 px instead of 1000 px (125% zoom on a 1366 px screen).
  - The LEVEL label is visually hidden (still read by screen readers), the picker and seed field are a little narrower, and an empty seed note takes no space, so the Challenge header stays on one row.
- Also fixed: after a level change, DIAGNOSIS shows "No run yet." again instead of an empty panel.
- Not changed: code lines longer than 36 characters, for example level 9's `repeat 8 [ if wall-ahead [ ... ] ]`, still scroll sideways. Item 5 is about comment lines, and the code is the reference program.
- Checks: a unit test on every starter's comment lines, and a browser check that measures each comment line of levels 1 to 9 against the editor's visible width at 1366x768.

| File | Old assertion | New assertion | Reason |
|---|---|---|---|
| tests/ui.test.js | grid `minmax(270px, 320px) minmax(360px, 1fr) minmax(300px, 400px)`, breakpoint 1000 px | grid `calc(36ch + 3.2em + 64px) minmax(360px, 1fr) minmax(300px, 340px)`, gutter is 3.2em, breakpoint 1180 px keeps the left width, no zone moves below 1440 px | item 5 |
| tests/ui.test.js | level 1 starter is "...; Goal: <objective>" on one line; other starters include "; Goal: <objective>" | the exact wrapped level 1 starter; for other levels, comment lines ≤ 36 characters and the goal lines rejoin to exactly "Goal: <objective>" | item 5 |
| tests/ux2.test.js, tests/starters-coach.test.js | line 2 is "; <title>", line 3 is "; Goal: <objective>", and the code starts at line 4 | the comment block rejoins exactly to "<title> Goal: <objective>", every comment line ≤ 36, the goal starts its own line, and the code is every non-comment line | item 5 |
| scripts/e2e-ux.js | after a level switch, the result panel is hidden | also "No run yet." is shown | item 3 follow-up |
## Item 6: bumper levels name the layouts once

- The layouts are now named in one place: the chips row, `LAYOUTS  A PASS  B FAIL  C FAIL  showing B`. Removed:
  - the "(layout B)" tags on the TELEMETRY tab and the BATTERY heading;
  - the "layout B:" prefix in the failure headline;
  - the "Layout B:" note above the causes;
  - the "Slowest layout: C." note.
- A multi-layout pass reads "PASS on all 3 layouts. Slowest: Reached the goal in 8.1 s ...".
- The orange two-sentence block above the arena is gone. The hint ends with one short sentence: "3 layouts (A, B, C): your program must pass all of them." (`hintText`).
- Browser check added: a level 7 failure shows exactly the three chips, "showing B", and no other "layout" text in DIAGNOSIS or the tabs. `e2e-ux.js` 36 of 36, `e2e-levels.js` with no page errors.

| File | Old assertion | New assertion | Reason |
|---|---|---|---|
| tests/ui.test.js | TELEMETRY tab and BATTERY heading each have a layout-tag span | neither has one; no `layout-tag`, `telemetry-layout`, `battery-layout` or `layout-note` on the page; the chips label "showing <name>" exists; no other layout naming in the result code | item 6 |
| tests/ui.test.js | layoutNote is "This level has 3 layouts (A, B, C) with different lengths. Your program must pass all of them." | layoutNote is exactly "3 layouts (A, B, C): your program must pass all of them."; hintText for levels 7 to 9 is exactly the hint plus that sentence, and unchanged elsewhere | item 6 |
| tests/ui.test.js | page has `id="layout-note"` | page has no `id="layout-note"` (seed-note is still checked) | item 6 |
| scripts/e2e-ux.js | layout note text above the arena; TELEMETRY tag empty after a switch | the hint ends with the exact sentence; no layout tag elements exist | item 6 |
## Item 7: slip numbers once

- In DIAGNOSIS the slip cause now reads "They asked the floor for more force than its grip allows (friction 0.08)."
- The force numbers appear once, in the bar caption under it: "asked for 4.48 N, grip limit 0.78 N" (`slipCauseText`).
- The explanation from `explain.js` keeps its numbers, because the coach's "Before:" line and the MCP output quote it.

| File | Old assertion | New assertion | Reason |
|---|---|---|---|
| scripts/e2e-markers.js | bar text equals the numbers read from the cause text | bar text equals the caption computed from the same run in Node; each of the two numbers appears exactly once in the card; the cause text has no numbers | item 7 |
## Item 8: fast save hook

- `.kiro/hooks/run-tests-on-save.json` now runs a fast subset: 19 files, 281 of 363 tests, 2.7 s measured three times on this machine.
  - The files: parser, physics, tuning, telemetry, explanations, UI helpers, level maps, structure checks, export, coach unit tests and the golden compatibility runs.
  - Left out: the 150-seed generator, objective and starter tests, the coach property and power searches, MCP and level tuning.
- The level hook (levels.js and gen.js) is unchanged and takes 9.6 s.
- The full suite (26 s on the last timing, up to about 45 s) is still run before every commit and before the browser scripts. The README lists the hook's files.

| File | Old assertion | New assertion | Reason |
|---|---|---|---|
| tests/hooks.test.js | the save hook equals exactly `node --test tests/` ("the first hook is unchanged") | the save hook equals exactly `node --test` plus the pinned 19-file list. A new test checks that every file exists, the physics, parser and UI helper tests are included, the four slowest files are left out, it is a real subset, and the README names every file. | item 8 |
## Item 9: final audit

- `scripts/audit.js` ran 16 states in 7 configurations, including 1366x768, 1920x1080, and 125% and 150% zoom.
  - The first pass flagged 105 states. Every flag came from the visually hidden LEVEL label: 1 px wide on purpose, so it always "overflows".
  - The audit now skips `.sr-only` elements in that one check. After that: 0 issues in 112 states, and no console errors.
- The after screenshots in `docs/screenshots/ux2/after/` were refreshed (4 configurations, 256 colours, 7.2 MB for both folders).
- 363 tests pass. `e2e-ux.js` 36 of 36 and `e2e-markers.js` 9 of 9 at 1366x768.

**Final polish, fixed:**

1. cm and battery percent in every user-facing text.
2. One failure headline, with the root-cause tag only when there are several causes.
3. "No run yet." instead of the 3-step list.
4. Guide line for a suggested fix ("Check the dashed path, then press APPLY FIX.") and after applying it ("Fix applied. Press RUN.").
5. Starter comments of at most 36 characters, with an editor wide enough to show them.
6. Bumper layouts named once (chips plus "showing B"), and the layout sentence moved into the hint.
7. Slip force numbers shown once.
8. A 3 s save hook; the full suite runs for commits and e2e.
9. A clean audit and refreshed screenshots.
# Final run (branch overnight)

## Item 3: spec audit fixes

- Added tests for two gaps the audit found: R2.7 (steady speed falls with the charge) and R9.8 (power in the TELEMETRY detail line).
- Moved two pieces of inline logic into pure helpers so they can be tested for behavior: `exportState` (task 42) and `telemetryDetail` (R9.8).

| File | Old assertion | New assertion | Reason |
|---|---|---|---|
| tests/ux2.test.js | `updateExportButton` contains `el.exportBtn.disabled = !ok` and `L.lang.parse(el.code.value).ok` | `updateExportButton` contains `var s = exportState(el.code.value, L.lang);` and `el.exportBtn.disabled = !s.enabled;`, and `exportState` itself is tested against the parser on 13 inputs in tests/spec-audit.test.js | spec audit D3: the helper the task asked for |
# Final close-out run

## Item 2: time budgets that follow machine speed

| File | Old assertion | New assertion | Reason |
|---|---|---|---|
| tests/gen.property.test.js | 150 seeds generate in `< 10000` ms | in `< budget`, where budget = 10000 x max(1, measured workload / 214.4 ms baseline); the test asserts the budget is never below 10000 and prints the ratio | close-out item 2: a slow or battery-powered machine failed a correct program |
| tests/gen.coach.test.js | the coach on 10 generated levels takes `< 15000` ms | `< budget`, the same rule with 15000 | close-out item 2 |
| tests/levels.tuning.test.js | the chapter 3 coach takes `< 15000` ms | `< budget`, the same rule with 15000 | close-out item 2 |

- On a machine at least as fast as the baseline the budget is exactly the original, so no test became less strict there. The rule itself is tested in `tests/perf-budget.test.js`.
# Final polish and content run

## B1: Watch demo on any level

| File | Old assertion | New assertion | Reason |
|---|---|---|---|
| tests/demo.test.js | `TOUR_STEPS` (one fixed level 1 script) has the order load, run, diagnosis, cause, suggest, apply, run, pass, end | `tourScript(level, layouts)` has exactly that order for all 9 levels and 10 seeds. It also checks: mode `fix`, the same waits, the load step's text is that level's own buggy starter, every hold is 400 to 4000 ms, and the fallback is exactly load (the reference), run, pass, end | B1: the tour plays on the current level |
| tests/demo.test.js | first caption "A program with a small bug", last "Fixed. Now try the ice levels.", every caption at most 60 characters | first caption exactly "Starter with a small bug. Goal: " plus that level's objective; last exactly "Fixed. Try the next level."; every caption one line and different; a run shown at once has exactly the `runInstant` caption | B1 asks for the goal caption and the new last caption; the goal can be longer than 60 characters |
| tests/demo.test.js | level 1 only: the starter fails, the coach fixes it, the fix passes; estimate under 35 s | for all 19 cases: the starter fails, the coach fixes it, the fix and the fallback reference pass every layout; estimate at most `TOUR_TARGET_MS` (40 s) and over 15 s | B1: about 40 s on any level |
| scripts/e2e-demo.js | one tour on level 1; cancelling and interference checked on level 4 | four tours (level 1, ice level 4, bumper level 7, seed 75), each checking that the level never changes while it plays; cancel at three moments; interference; disabled during a coach search | B1 |
## B2: Next level

- Design decision: the Next level button is in the RESULT panel, which is in the DIAGNOSIS tab. After a pass the app used to select TELEMETRY (R15.8), which hid the button, so after a pass it now selects DIAGNOSIS. TELEMETRY stays one click away. R15.8, design section 16 and the README are updated.

| File | Old assertion | New assertion | Reason |
|---|---|---|---|
| tests/ux2.test.js | `tabForState('pass', 'diagnosis') === 'telemetry'` | `tabForState('pass', 'diagnosis') === 'diagnosis'` and `tabForState('pass', 'telemetry') === 'diagnosis'` | B2: the Next level button must be visible after a pass |
| scripts/e2e-ux.js | after a pass the TELEMETRY tab is selected | after a pass DIAGNOSIS is selected, the panel heading is RESULT, and the Next level button exists; the guide text is unchanged | B2 |
## Final GUI run (R17): replaced assertions and audit rule changes

- `tests/ui.test.js` "the arena column takes the spare width": the media block it reads starts at `@media (max-width: 1680px)` instead of `1440px`. The tagline now hides below 1680 px, because the chapter badge and "Levels passed N/9" joined the header and the row wrapped to two lines at 1920x1080 and 125% zoom (found by the visual audit). The assertion is the same, no grid change inside that block, over a wider range (1680 to 1180 px instead of 1440 to 1180), so it is at least as strict.
- `scripts/audit.js`: the "canvas is small" rule (under 280x200 px) now skips `#comp-diagram`, the 160x90 component-card diagram that R17.4 asks for. The rule still applies to the arena and the graph, and the "stretched canvas" rule still applies to every canvas, including the diagram.
- `scripts/audit.js` gains two checks: the arena margin pattern never touches the maze (`data-margin-clear` at least 0 px), and the page never scrolls at 1366x768. It also gains two states: `intro-banner` and `components`.
