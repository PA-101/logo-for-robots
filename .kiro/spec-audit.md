# Spec audit

Date: 2026-11-29. Agent: `.kiro/agents/spec-auditor.md`, read-only (it can read files only; writing files and shell are denied). It was invoked once as a Kiro sub-agent from the IDE session and did not run any tests or scripts.

The findings below are the agent's report in substance, shortened but not changed in meaning. The last column is my check of each finding against the files, and what was done.

## A. Requirements with no test (or only partial coverage)

| ID | Agent's finding | Check and action |
|---|---|---|
| A1 | R9.8 (power in the readout): no test. The code now shows power in the TELEMETRY tab. | **True.** Moved the TELEMETRY detail line into a pure helper `telemetryDetail` and added a test (`tests/spec-audit.test.js`), including a real run after `power 60`. R9.8 reworded (see B3). |
| A2 | R2.7 (no-load speed falls with charge): voltage is tested, speed is not. | **True.** Added a test in `tests/sim.test.js`: steady speed at charge 10, 5 and 1 falls, and speed / open-circuit voltage is the same within 1%. The physics was not changed. |
| A3 | R8.8 for a program with no numbers to edit: no test of the "no singles" branch. | **False.** `tests/coach.test.js` "a program with nothing to change says so" covers it (`wait 30`, `tried 0`, the message). The message differs from R8.8; see B6. |
| A4 | R12.8 with `Infinity`: a test fixes `Infinity -> 1`, but R12.8 says "round and clamp". | See B7. |
| A5 | Browser-only requirements (R1.1, R3.6, R4.2-R4.4, R6.1, R6.2, R6.4, R8.14, R13.3, R14.6, R15.11-R15.13): only partial coverage, by scripts in `scripts/`. | **True.** These need a browser. They are covered by `e2e-ux.js`, `e2e-levels.js`, `e2e-coach.js`, `e2e-markers.js`, `e2e-demo.js` and `audit.js`, and by item 4's soak script. No change. |
| A6 | R7.1 (works from `file://`): only relative-path tests in Node; real loading only by scripts. | **True.** Item 4's soak script loads the page from a file path. |
| A7 | Other requirements have covering tests. | No action. |

## B. Requirements the code contradicts

| ID | Agent's finding | Check and action |
|---|---|---|
| B1 | Saving is out of scope (requirements header, product.md, design section 14), but `ui.js` `createStore` remembers each level's program and the last level in localStorage. | **True.** This was a requested UX fix (persistence, UX run). It is a product scope question, not a doc typo, so it is listed in `.kiro/overnight-report.md` for a decision. The requirements now name the browser-storage memory explicitly, and the scope line still excludes accounts and saving files. |
| B2 | R15.8 says DIAGNOSIS shows the three first-run lines; the page says "No run yet.". | **True: doc drift.** R15.8 updated to "No run yet." (the user's final-polish item 3). |
| B3 | R9.8 (power in the readout under the arena) conflicts with R15.2 (the line under the arena is time, state word and slips); the code follows R15.2. | **True: doc drift.** R9.8 now says the TELEMETRY tab shows the current power. |
| B4 | R15.5 and R1.1: `EXAMPLE_PROGRAM` passes level 1, and the "Basics 1-3" shortcut uses it; a saved program overrides the starter. | **Partly true.** Loading a level shows the buggy starter (tested). The JUMP TO starters are separate by design (the Basics one shows a passing run; tested in `tests/ui.test.js`). R15.5 and design section 16 now say that a remembered program and the JUMP TO starters take precedence. |
| B5 | The MicroPython export and Watch demo are in no requirement. | **True: doc drift.** Added R14.8 (MicroPython target, user-requested in the UX run) and R16 (Watch demo, user-requested in this run). |
| B6 | R8.8: with no numbers to edit, the coach says "This program has no distances or turn angles to change..." with no closest distance and no "different command" wording. | **True, but not a bug.** No candidate is tried, so there is no closest attempt to report. R8.8 now describes that case. The existing test pins the message. |
| B7 | R12.8: `clampSeed(Infinity)` gives 1, not 150. | **True.** It is pinned on purpose by `tests/gen.property.test.js` (non-finite seeds give 1). Changing it would be a behavior change nobody asked for, so R12.8 now states the non-finite rule. |
| B8 | R14.6 names the button "EXPORT TO MICROCONTROLLER CODE"; the page says "Export code". | **True: doc drift.** R14.6 updated. |
| B9 | R5.3 asks for "the total charge used"; the text says "after using 100% of its charge". | **True: doc drift** after the final-polish units change. R5.3 now asks for the percentage. |

## C. Design values that differ from the code

| ID | Agent's finding | Check and action |
|---|---|---|
| C1 | Section 14 shows "FAIL: layout B: Stalled against a wall (root cause, at 4.2 s)" and says the status line names the failing layout. | **True.** Section 14 updated: headline "FAIL: <title> (at T s)", layouts named by the chips and "showing B". |
| C2 | Units: the design still has metres and coulombs in examples (sections 8, 11, 15, 16); `docs/mcp-proof.md` quotes "0.51 m". | **True for design.md**, now updated to cm and percent. `docs/mcp-proof.md` is a raw transcript and is left as recorded (the earlier MCP output was recorded before the units change). |
| C3 | `statusStrip` signature and end-word rules differ from section 16. | **True.** Section 16 updated with `(state, events, result, phase, stallTime, rootType)` and the root-cause word. |
| C4 | Section 14 says "Challenge mode"; the picker says "Challenge 1-150". | **True.** Updated. |
| C5 | Section 16 says left 320 px, right 400 px; the CSS has `calc(36ch + 3.2em + 64px)` and `minmax(300px, 340px)`. | **True.** Updated. |
| C6 | Section 16 says reduce the last numeric command; `buggyStarter` walks back when that still passes. | **True.** Updated (seeds 107 and 132). |
| C7 | Section 8 says up to 5 parse errors; `parse` returns one. | **True** (checked: three bad programs give 1 error each). The requirement (R1.10) asks for "an error". The property test checks at most 5, so both hold. The design now says parsing stops at the first error. |
| C8 | Sim details not in the design: `MAX_EVENTS = 500`, `DEFAULT_CAPACITY`, `state.steps`, `state.stallTime`, the `|w| < 0.05` end condition, the `opts` argument. | **True.** Added to design section 3 as documentation; nothing in `sim.js` changed. |
| C9 | `plotBounds` also returns `tMin`; samples carry `slip` and `stall`. | **True.** Added to section 8. |
| C10 | Export structure differs from the section 15 sketch; the global key is `LFR.exporter`. | **True.** Section 15 updated. |
| C11 | Generator hint example, the margin loop's rounding, and extra fields differ from section 13. | **True.** Section 13 updated. |
| C12 | Coach details (rounding, `ATTEMPT_LIMIT`, `progress.phase`, edit fields) are not in section 11. | **True.** Added. |
| C13 | Task 38 lists four test files, but the hook runs five; the save hook now runs a fast subset. | **True.** Task 38 and section 15 updated. |
| C14 | Canvas colors (`#030603`, ice and slick blues) are outside the palette. | **True.** The steering palette is for page elements. The canvas colors are now listed in design section 14. No color changed. |
| C15 | Hash options, the boot screen and the shortcut starters are not in the design. | **True.** Added to section 14. |

## D. Tasks ticked but not really done

| ID | Agent's finding | Check and action |
|---|---|---|
| D1 | Task 49: `docs/mcp-proof.md` says "the three tools have NOT been called through Kiro yet", and the "blocked" section is stale. | **Partly true.** The calls were made, and the raw results are under "## Through Kiro" at the end of the file, so the task is done. The old status line above that section was left unchanged on purpose (rule: do not change the earlier transcript). A one-line note at the top now points to the later section, so a reader is not misled. |
| D2 | Task 48: the after screenshots cover 1366x768 at 100/125/150 and 1920x1080 at 100, but not 1920x1080 at 125 or 150. | **True.** The audit ran all seven configurations, but only four were saved. Item 7 of this run saves all seven. |
| D3 | Task 42: "helper for enabled state" is inline in `updateExportButton`; the test only reads the source text. | **True.** Moved into the pure helper `exportState` with a behavior test against the parser. The source-text assertion was replaced by an equally strict one (logged in `.kiro/ux-report.md`). |
| D4 | Task 14: the manual walkthrough and "finish README" cannot be checked by reading files. | No action. Item 4's soak run is the closest automated equivalent. |

## Limits the agent stated

It did not run tests or scripts. It read about a third of `ui.js`, and did not read `style.css` or the README in full.
