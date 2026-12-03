# Logo for Robots

## For judges (60 seconds)

- **Open it:** https://pa-101.github.io/logo-for-robots/ (or double-click `index.html`; there is nothing to install).
- **Press "Watch demo"** under the editor. A tour of the level you are on (about 20 to 40 s; any level or challenge seed) runs that level's starter, which has a small bug. It shows why the run failed, marks where on the map, lets the Auto-Fix Coach suggest a fix with a dashed path, applies it and runs again. On long levels the first run is shown at once, and the caption says so. If the coach found no fix, it would run the level's own solution instead and say so. Esc or "Stop demo" ends it; the level never changes, and your own program, tab and speed come back.
- **Three things to try:**
  1. **Grip and Power 4-6** (JUMP TO): RUN. At full power the wheels slip on the ice and the battery runs flat. DIAGNOSIS shows the force the wheels asked for against the grip limit. Press SUGGEST A FIX: the coach adds a lower `power` and the run passes.
  2. **Bumpers 7-9**: RUN. The chips show `A PASS  B FAIL  C FAIL`, because a measured distance only fits one corridor length. Replace the first line with `until-bump` and `back 15`, and all three pass.
  3. **Challenge 150**: a generated level with 10 turns and ice. Its title and objective are counted from the map. Fix the starter by hand or with the coach.
- **How Kiro was used** (details in `docs/kiro-writeup-draft.md`):
  - [`.kiro/specs/logo-robots/`](.kiro/specs/logo-robots/): requirements, design and tasks;
  - [`.kiro/steering/`](.kiro/steering/): product, tech and design rules;
  - [`.kiro/hooks/`](.kiro/hooks/): two test hooks;
  - [`.kiro/agents/`](.kiro/agents/): two read-only custom agents, a UX reviewer and a spec auditor;
  - [`docs/mcp-proof.md`](docs/mcp-proof.md): the simulator as an MCP server, called through Kiro;
  - [`tests/`](tests/): unit and property-based tests.
- **Run instantly** (next to RUN, or Shift+Enter) skips the animation: the same run goes straight to its result, with the same arena, trail, graph and DIAGNOSIS.
- **Run the tests:** `node --test tests/` or `npm test` (Node 18 or newer, no dependencies): 408 tests in 38 files.

---

Write a few lines of Logo, watch a simulated robot run them, and find out why real robots do not behave like a perfect turtle.

This project revives Logo, the 1960s turtle-programming language, to teach how real robots behave: motors lose torque as they speed up, stalled motors draw maximum current, batteries sag and run flat, wheels slip on ice, and a robot that cannot see a wall has to feel for it. It is an entry in the Kiroween 2026 hackathon, Resurrection category.

**Live:** https://pa-101.github.io/logo-for-robots/

**Quick start:** open the page, press RUN, read DIAGNOSIS, press SUGGEST A FIX, then RUN again.

## How to run

- Open the live link above, or
- Double-click `index.html` in a current desktop browser. There is no build step, no server, no install and no network access.

## Tests

To run the tests, use Node 18 or newer (or `npm test`):

```
node --test tests/
```

That is the full suite: 408 tests in 38 files, about 30 to 35 s on the development laptop on AC power, and longer on battery. Run it before every commit and before the browser scripts in `scripts/`.

**Kiro save hooks.** Saving a `.js` file runs a fast subset of the suite, 282 tests in about 3 s. The subset has these files in `tests/`:

- parser: `lang.test.js`, `lang.property.test.js`, `lang.bumper.test.js`;
- physics: `sim.test.js`, `sim.property.test.js`, `sim.bumper.test.js`, `tuning.test.js`;
- telemetry and explanations: `telemetry.test.js`, `explain.test.js`;
- UI helpers: `ui.test.js`;
- level maps: `levels.test.js`, `levels.chapters.test.js`;
- structure: `smoke.test.js`, `nodom.test.js`, `paths.test.js`, `hooks.test.js`;
- export and coach: `export.test.js`, `coach.test.js`;
- compatibility (golden runs): `compat.test.js`.

The slow files are left out: the 150-seed generator, objective and starter tests, the coach property and power searches, MCP and level tuning. Saving `levels.js` or `gen.js` also runs the level and generator tests, in about 10 s.

**Time budgets that follow machine speed.** Three tests check speed as well as results: 150 seeds generate in under 10 s, the coach fixes 10 generated levels in under 15 s, and the chapter 3 coach searches finish in under 15 s.

- Before timing, each test times a fixed deterministic workload: 200 runs of level 4's reference program, fastest of 3 (`tests/perf-budget.js`).
- It compares that time with a baseline recorded in the same file: 214.4 ms, the fastest of 3 measurements on 2026-11-30, on AC power.
- It scales its budget by the ratio. The budget is never below the original 10 s or 15 s, so a machine at least as fast as the baseline gets exactly the original budget, and only a measurably slower one (on battery, or busy) gets proportionally more.
- The ratio, the workload time and the budget are printed in the test output, for example `machine-speed ratio 1.49 (workload 320.3 ms vs baseline 214.4 ms, ...); budget 14938 ms (original 10000 ms)`.

## What is in it

**Three chapters of handpicked levels**

| Chapter | Levels | What it teaches |
|---|---|---|
| 1. Basics | First Steps, Staircase, Slippery Corner | distances, turns, `repeat`, a first slippery patch and a small battery |
| 2. Grip and Power | Ice Hairpin, Frozen Switchback, Black Ice | at full power the wheels spin on ice and the battery runs flat; lower `power` keeps grip |
| 3. Bumpers | Dark Corridor, Long Hall, Find the Door | each level has 3 layouts, and a program must pass all of them; measured distances fail, `until-bump` and `if bumped` work |

**Challenge mode:** levels 1 to 150 built from a seed. The generator lays out a corridor and derives the reference program from the same path, so every seed is solvable by construction. A test checks all 150. Later seeds have more turns, then slick patches (from seed 31), then ice where lower power is needed (from seed 91). The battery and time limits come from simulating the reference program with a safety margin.

Every level shows a title, a one-sentence objective and a hint you can open. Generated levels describe themselves from the map: the number of turns, the number of slick or icy patches (one patch is one unbroken stretch), and the path length, called a `winding path` when it turns and a `straight corridor` only when it does not.

**Starters:** every level, including all 150 seeds, opens with a runnable program whose first comment says `starter: has a small bug`. It is the level's reference solution with the number in its last command made smaller, so the first RUN fails and the coach can fix it. Your own edits are remembered per level instead.

The JUMP TO buttons (Basics 1-3, Grip and Power 4-6, Bumpers 7-9, Challenge 75, Challenge 150) load a level with a starter that shows that chapter's lesson. Each has a tooltip saying what it loads.

## The screen

Three zones, so there is little on screen at once:

- **Left:** one guide line that says what to do next, the editor, RUN, **Run instantly** (Shift+Enter: the same deterministic run, taken straight to its end, with the same arena, trail, graph and DIAGNOSIS as a live run), RESET and the speed buttons. Under them, COMMANDS opens a list of every command with an example, COMPONENTS opens the component cards (below), and Export code opens the export window. Export is available whenever the program has no errors.
- **Center:** one header bar with the level picker (and, in Challenge mode, the seed with PREV and NEXT), then the title, objective and hint, the arena, and one status line: time, a state word (READY, RUNNING, SLIPPING, STALLED, GOAL, OUT OF BATTERY, TIMEOUT, STOPPED) and `slips so far`.
- **Right:** two tabs. TELEMETRY is shown while the robot runs. DIAGNOSIS is shown when a run ends: WHY DID IT FAIL? after a failure, and the RESULT banner with a **Next level** button after a pass. Before the first run it says "No run yet.".

**Chapter themes and component cards.** Each chapter has its own accent colour on the panel borders, the level title, the RESULT heading and the arena frame: Basics green, Grip and Power ice cyan, Bumpers amber and Challenge violet. The header names the chapter and shows "Levels passed N/9". The first time a level uses a mechanic, a one-line banner such as "New: Ice patches - learn more" appears under the objective. The mechanics are motors and battery (level 1), ice and the power command (level 4), the bumper and layouts A/B/C (level 7), the wall-ahead sensor (level 9) and generated levels (any challenge seed). "learn more" opens a card with one sentence, a small diagram drawn in code and an example line. "Try this line" adds that line to the end of your program, and UNDO takes it out again. DISMISS hides the banner for good. COMPONENTS reopens any card. The arena margin, outside the maze, has a faint chapter pattern. The robot's shell glows less as the battery drains, its wheels glow amber while they slip, and the trail is brighter where it drove faster. A pass plays a short burst inside the goal (1.2 s).

If your system asks for reduced motion, nothing on the page animates: no boot typing, no glow or flash, no scanlines, the arena does not pulse or blink, and the pass burst is a still drawing. At 1366x768 everything fits without scrolling the page; the right panel scrolls inside itself if a diagnosis is long.

## Commands

| Command | Example | Meaning |
|---|---|---|
| `forward N` | `forward 50` | drive forward N cm |
| `back N` | `back 20` | drive backward N cm |
| `left N` | `left 90` | turn left N degrees |
| `right N` | `right 45` | turn right N degrees |
| `wait N` | `wait 1` | stop the motors for N seconds |
| `power N` | `power 60` | drive at N percent power (10 to 100) from here on |
| `until-bump` | `until-bump` | drive forward until the front bumper touches a wall (gives up after 15 s) |
| `repeat N [ ... ]` | `repeat 4 [ forward 50 right 90 ]` | run the block N times |
| `if wall-ahead [ ... ]` | `if wall-ahead [ left 90 ]` | run the block if the distance sensor sees a wall closer than 35 cm |
| `if bumped [ ... ]` | `if bumped [ back 10 ]` | run the block if the robot touched a wall since the last check |
| `; text` | `; my note` | a comment |

## After a run

- **TELEMETRY tab:** a live graph of speed, motor current and battery level, and the battery gauge.
- **DIAGNOSIS tab:** on a pass, a one-line RESULT banner and a Next level button (levels 1 to 9 in order, then Challenge 1, then the next seed; none after seed 150). On a failure, "WHY DID IT FAIL?" lists the causes found in the run's event log, earliest first, with real numbers. For example: "The robot stalled against a wall for 3.5 s, drawing 0.72 A." Click a cause to ring the robot's position at that moment on the map; the legend names the cause and time. A slip cause also shows two bars, the force the wheels asked for and the grip limit, with the numbers. On bumper levels, chips show A PASS, B FAIL, C FAIL, and clicking one replays that layout.
- **Auto-Fix Coach:** while it searches, a progress bar shows how many changes it has tried out of 3000, and **Cancel** stops it without changing anything. SUGGEST A FIX tries small changes to the numbers in your program (distances, turn angles, waits, power) and simulates each one. It shows the smallest change that passes as a side-by-side diff, with a before and after explanation in numbers, and draws the fixed program's path as a dashed `suggested path` in the arena. APPLY FIX puts it in the editor. If nothing passes, it says so and names the closest attempt. When wheel slip caused the failure on an icy level, it tries power changes first.
- **Apply and undo:** APPLY FIX clears the old result, puts the fix in the editor, and offers UNDO to bring back your previous program.
- **Export:** Export code turns the program into code for a two-wheeled robot whose two motors run through a motor-driver board. Pick the language in the dialog, then press COPY:
  - **C++:** you provide five small board functions (motor PWM, distance sensor, bumper, delay, clock).
  - **MicroPython:** uses the standard `machine` and `time` modules. You set the pin numbers at the top and fill in a placeholder distance-sensor function.

  Both use the same timing constants, derived from the simulator. The dialog's HARDWARE NOTES explain what to calibrate (cm per second at power 100, turn degrees per second, battery sag) and what real robots add that the simulator does not.

## Keyboard

| Key | What it does |
|---|---|
| Ctrl+Enter (Cmd+Enter on a Mac) in the editor | run the program |
| Shift+Enter in the editor | Run instantly: run the program to its end at once and show the result |
| Tab and Shift+Tab | move between controls; inside the export window, focus stays in the window |
| Esc | close the commands list or the export window (focus returns to the button that opened it) |
| Left and Right arrows on a focused tab | switch between DIAGNOSIS and TELEMETRY |
| Enter or Space on a focused button | press it |

The editor remembers your program for each level, and the page reopens on the last level you used. Levels you have passed get a check mark ("passed") in the level picker, and a passed challenge seed shows one next to the seed field. The component cards you have dismissed or opened are remembered too. All of this is stored in your browser's local storage. If storage is blocked, the page still works but forgets on reload.

## Developer tools (not part of the app)

- `tools/sim-mcp/`: the simulator as an MCP server with `list_levels`, `run_program` and `suggest_fix`. See its README for how to register it in Kiro. `docs/mcp-proof.md` has the raw outputs of all three tools called through Kiro, and the earlier direct stdio run.
- `scripts/`: headless-browser checks (`e2e-levels.js`, `e2e-coach.js`, `e2e-ux.js`, `e2e-markers.js`, `e2e-demo.js`, `e2e-instant.js`, `e2e-defects.js`, `e2e-polish.js`, `e2e-demo-levels.js` (Watch demo stays on the level it was started on, levels 2 to 9 and seeds 42 and 150), `e2e-gui.js` (chapter themes and component cards), `e2e-soak.js`, `audit.js`; before and after screenshots of the redesign are in `docs/screenshots/ux2/` and `docs/screenshots/gui-final/`), `gallery.js` (the six images in `docs/screenshots/gallery/`, each from a fresh browser profile), a compile check for exported code (`check-export-compiles.js`, needs g++), and `record-golden.js`. That last one recorded the compatibility fixture once, before the power and bumper change.
- **Submission check:** `node scripts/verify-submission.js` prints PASS, FAIL or WARN for each item and runs the full suite. It checks the license, the `.kiro` folder (2 agents, 2 hooks, a valid `mcp.json`), the live link, relative paths only, no URLs in the app files, the required docs, and no fill-in placeholders (the ones marked YOU) left in this README. Placeholders in `docs/` are a WARN.
- **Soak test:** `node scripts/e2e-soak.js [screenshot-folder] [rng-seed]` needs Chrome or Edge installed, and takes about 11 minutes. It drives the real UI from a file path at 1366x768. It checks:
  - all 9 reference programs pass;
  - all 9 starters fail, then the coach fixes them;
  - 25 random challenge seeds pass (the seed list is printed and fixed by the rng seed);
  - edge cases: blocked storage, double-click on RUN, RESET, level change, resize and hidden tab mid-run, an empty program, the 2000-command limit;
  - no console errors.
  Set `LFR_TMP` to keep the browser profile inside the repo.
- `.kiro/`: steering, specs (requirements, design, tasks), two hooks that run tests on save, and `build-report.md`.

## Known limitations

- The battery capacity is scaled for demo: levels use a few coulombs so a flat battery happens within seconds.
- The wheel inertia in the model is about 20 times a real wheel's. A realistic value makes the 60 Hz simulation unstable, so wheel slip mostly shows as acceleration limited by friction, not as a visibly spinning wheel.
- The cruise current is lower than a real robot's, because the model has little drag and no rolling resistance. A stalled robot draws about 25 times the cruising current.
- The coach is search-based planning: a deterministic search over small numeric edits, each checked in the simulator. No trained model is involved. It only changes numbers and inserts `wait` or `power`; it cannot add missing commands.
- The exported C++ and MicroPython are uncalibrated. Their timing comes from the simulator, and moves are timed with no wheel encoders (dead reckoning), so a real robot will drift until the constants are tuned on it. Neither export has been run on a real robot: the C++ samples are compiled with g++, and the MicroPython samples are compiled and run under CPython with stand-in hardware modules.
- 2D only, no sound, no accounts, no accounts or server saving.
