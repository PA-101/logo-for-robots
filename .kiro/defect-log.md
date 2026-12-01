# Defect log (final polish run)

Hostile-tester review of the code, 2026-11-30, branch `overnight`, rollback tag `before-final-polish` (`78291ea`). Each suspected defect has an ID, file and line (at `78291ea`), how to reproduce, a severity and a status.

Statuses:
- **open**: reproduced, not fixed yet;
- **fixed (commit)**: reproduced first by a failing check, then fixed;
- **not a defect**: did not reproduce, or works as designed (with the reasoning);
- **deferred**: real, but outside this run's budget or a design question.

| ID | File:line | Defect and how to reproduce | Severity | Status |
|---|---|---|---|---|
| D1 | index.html:107 (`#status`), ui.js `updateReadout` | The status line is a live region (`role="status"`, `aria-live="polite"`), and during a run its text ("t 1.2 s ...") changes up to 60 times a second, so a screen reader would announce it again and again. Repro: count changes to `#status` during a 2 s run in the browser (21 in 2 s at 1x). | medium | fixed: `#status` is `aria-live="off"`; the guide line still announces each state. Checks: `tests/spec-audit.test.js` and `scripts/e2e-defects.js`, both failing before the fix |
| D2 | ui.js `loadLevel` (save on leave) and the JUMP TO click handler | JUMP TO overwrites the user's saved program for that level with the lesson starter, and leaving any level saves the editor text. Repro: on level 4 type your own program, click JUMP TO "Grip and Power 4-6", reload: your program is gone, so data is lost. | medium | fixed: no save on leave (the editor already saves on every edit, and APPLY and UNDO save explicitly), and JUMP TO no longer writes its starter. Regression check: `scripts/e2e-defects.js` D2, failing before the fix; `e2e-ux.js` persistence checks still pass (36/36) |
| D3 | ui.js `lockEditor` | During a run or a coach search the level picker is disabled, but the seed field, PREV and NEXT are not, so a click changes level mid-run or cancels the search. Repro: Challenge mode, RUN, click NEXT while it runs. | low | fixed: `lockEditor` disables SEED, PREV and NEXT with the picker, and `loadSeed` ignores calls while running or searching. Regression check: `scripts/e2e-defects.js` D3, failing before the fix |
| D4 | ui.js `fitCanvases` and `sizeArena` | The canvases are rebuilt only when their CSS size changes, not when `devicePixelRatio` changes at the same size (a window moved to a high-DPI screen), so they stay blurry. Repro: change the device scale factor from 1 to 2 at the same window size and compare `canvas.width` with `clientWidth x 2`. | low | open |
| D5 | ui.js `startTour` | Watch demo can start while a coach search is running and silently cancels it. Repro: SUGGEST A FIX on a slow ice level, then press Watch demo at once. | low | open (handled with enhancement B1, which disables the button during a search) |
| D6 | ui.js `drawRobot` (150 ms stall blink), `drawGraph` (160 ms blink), goal pulse | Clock-driven blinking and pulsing ignore `prefers-reduced-motion`; the steering also says "no flicker animation". Repro: emulate reduced motion and draw the arena twice; the pixels differ. | low | open (handled with enhancement B5) |
| D7 | ui.js `TOUR_WAIT_LIMIT_MS` | The fixed 15 s wait limit is too short for long levels at 4x (ice starters run 30 s or more of simulated time). It only matters once the tour can run on any level. | low | open (handled with enhancement B1) |
| N1 | ui.js `parseLevelKey` | `#level=42` or `1e9`: these become ids above 9, but `levels.getLevel` falls back to level 1 and everything after uses the returned level's id. Checked in Node: no throw, level 1 is shown. | none | not a defect |
| N2 | lang.js | Hostile parser inputs (100k brackets, nesting 5000 deep, a 1 MB program, `1e400`, `-0`, hex, Unicode digits, NUL) return error objects in 0 ms because of the 5000-character limit. Nothing throws. | none | not a defect |
| N3 | lang.js `countCommands` | `repeat 100 [ repeat 20 [ forward 1 ] ]` (exactly 2000 forwards) is rejected by the 2000-command limit, because each repeat node also counts as a command. That is the defined counting, and the error message is clear. | none | not a defect (design) |
| N4 | tools/sim-mcp/server.js | Malformed requests: non-JSON, a missing method, null params, an unknown tool, unknown or fractional level ids, a non-string program, a 2 MB program, a JSON array. All get a JSON-RPC error or a tool error, and the server stays up. | none | not a defect |
| N5 | coach.js, explain.js, export.js, gen.js | Null, garbage and odd-typed inputs (null level, events with null entries, an object as export input, the string "7", 7.5 and `{}` as seeds) return error objects or sensible results. None throws. | none | not a defect |
| N6 | ui.js `drawArena` | `var g` is the goal and is reused as the ghost-path loop index. Both are function-scoped vars; the goal is not used after the loop, so the behavior is right, but it reads oddly. | none | not a defect (style) |
| L1 | ui.js `parseLevelKey` | `#level=c2.5` opens level 1, while the seed field rounds 2.5 to seed 3. Only a hand-written URL hits this. | low | deferred |
| L2 | ui.js `updateGutter` | A huge program restored from storage (far over the 5000-character run limit) rebuilds a gutter line per line on every keystroke and could be slow. Only reachable by editing storage by hand. | low | deferred |
