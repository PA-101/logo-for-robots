# Devpost: final content

Every statement here was checked against the repository on 2026-12-01 (branch `overnight`, final GUI run). `[YOU: ...]` marks things only you can write or confirm.

## Fact-check

| Item | Claim | Status | Evidence |
|---|---|---|---|
| a | 9 handpicked levels in 3 chapters, plus 150 generated levels, all solvable | VERIFIED | `tests/levels.chapters.test.js` "there are 9 levels in 3 chapters, ids 1 to 9 in order". `tests/gen.property.test.js` "property: every generated reference passes with at least 25 percent margin in time and charge" runs all 150 seeds. `tests/levels.tuning.test.js` checks every handpicked reference on every layout. |
| b | Spec size | VERIFIED | `.kiro/specs/logo-robots/requirements.md`: 17 requirement groups (R1 to R17), 145 numbered requirements. `tasks.md`: 55 tasks, 55 ticked. |
| c | Steering files | VERIFIED | Three: `.kiro/steering/product.md`, `tech.md`, `design.md`. |
| d | Hooks and the save-hook subset | VERIFIED | `.kiro/hooks/run-tests-on-save.json` runs 19 test files on any `.js` save: 282 tests in 2.5 to 2.6 s, measured on 2026-12-01 on AC power. `.kiro/hooks/run-level-tests-on-save.json` runs 5 level and generator test files when `levels.js` or `gen.js` is saved. `docs/screenshots/hooks/` holds only a README, with no screenshots. |
| e | Two custom agents | VERIFIED | `ux-reviewer` (`.kiro/agents/ux-reviewer.md`) reported 15 findings, 1 High: the status line said OUT OF BATTERY while DIAGNOSIS named a stall. It was fixed with a test in `4e13b5f`, and every response is in `.kiro/ux-review.md`. `spec-auditor` (`.kiro/agents/spec-auditor.md`) found requirements without tests (A1, A2; 2 tests added in `ada0b21`), documentation drift (fixed in `7ca3034`) and a stale line in `docs/mcp-proof.md`. Its finding A3 was wrong: the test it called missing exists. No finding was an app bug. Report: `.kiro/spec-audit.md`. |
| f | sim-mcp | VERIFIED | `tools/sim-mcp/server.js` has 3 tools (`list_levels`, `run_program`, `suggest_fix`), registered in `.kiro/settings/mcp.json` as `node tools/sim-mcp/server.js`. They were called through Kiro on 2026-11-25 (`docs/mcp-proof.md`, "Through Kiro"), and `tests/mcp.test.js` tests them over stdio. |
| g | Property-based tests and their generator | VERIFIED | No fast-check and no library: a seeded mulberry32 generator in `tests/helpers.js`, which prints its seed on failure. Property files: `lang.property.test.js`, `sim.property.test.js`, `coach.property.test.js`, `gen.property.test.js`. Property tests also appear in `lang.bumper.test.js`, `sim.bumper.test.js`, `export.test.js`, `export.micropython.test.js` and `gui.test.js` (the margin pattern never touches the maze). |
| h | Sabotage checks | VERIFIED | Deliberately broken code against the property tests (`docs/kiro-writeup-notes.md`): task 9, 4 changes to `sim.js`, 3 caught; task 16, 3 changes to `coach.js`, 3 caught; task 22, 4 changes to `sim.js`, 4 caught. That is 10 of 11. New this run, `tests/compat.sensitivity.test.js` replays golden run 0 with the battery capacity changed by 0.0001 C, and separately with the cruise duty changed by 0.0001: both changes are caught (2 of 2), and the unchanged replay still matches. |
| i | Compatibility fixture | VERIFIED | `tests/fixtures/golden-runs.json`: 162 runs and 20 coach results, compared byte for byte (`tests/compat.test.js`). The sensitivity test from item h now exists. It changes the duty through the exported constants object, with no edit to `sim.js`. |
| j | Tests and browser checks | VERIFIED | 408 tests in 38 test files. Soak: 55 of 55 checks. Visual audit: 18 states in 7 window sizes and zoom levels, 0 of 126 with issues. `scripts/e2e-demo-levels.js`: 35 of 35 checks. `scripts/e2e-gui.js`: 22 of 22 checks. |
| k | Export targets | VERIFIED, with limits | C++ and MicroPython (`export.js`). Tested: fixed output for 5 samples per target, never throws, no brand names. The MicroPython samples compile and run under CPython with stand-in hardware. The C++ samples compile with g++ (`scripts/check-export-compiles.js`, a script, not part of `npm test`; all 5 compiled today). NOT tested: any real robot or microcontroller, and the timing constants are uncalibrated. |
| l | Static site | VERIFIED | No backend and no network calls. `index.html` loads `style.css` and 9 scripts by relative path, with no fonts, images or CDN (`tests/paths.test.js`, `tests/smoke.test.js`). Works from `file://` and on GitHub Pages. The diagrams, patterns and burst are drawn on canvas. |
| m | Kiro powers, Crew, CLI, Web | Powers VERIFIED (not used); Crew, CLI and Web UNVERIFIABLE | No powers are installed or referenced, and both agents set `includePowers: false`. Nothing in the repository shows whether Crew, CLI or Web was used. `[YOU: say which you used]` |
| n | Dates, commits, outside material | VERIFIED | First commit `b08ad93` on 2026-11-22, after the 2026-10-30 start. 118 commits on `overnight`, counting the one that adds this file. No outside code, fonts or images: no dependencies, system monospace fonts only, and all PNGs are screenshots of the app. LICENSE: MIT, "Copyright (c) 2026 Pranav Anand". |
| o | Watch demo report | VERIFIED (not reproduced) | The report: Watch demo went to level 1, then to level 2, and stopped. `scripts/e2e-demo-levels.js` found the tour staying on its level in every case. The report matches the code before `d4d0443`, whose tour always loaded level 1 and then restored the user's level. |

## Tagline

Logo, revived, to show why real robots miss the goal

(52 characters)

## Elevator pitch

Write 1960s Logo and a simulated robot runs it with motors, a battery and slipping wheels. When it fails, you see why in real numbers, and a search-based coach suggests the smallest fix.

(186 characters, counted with node)

## Pitch (about 120 words)

Beginners learn programming with a perfect turtle: `forward 50` always moves exactly 50. Real robots do not. Logo for Robots brings back Logo, the 1960s turtle language, and runs each program on a simplified physics-based simulation of a two-wheeled robot. Motors lose torque as they speed up, a stalled motor draws its maximum current, the battery sags and runs flat, and wheels slip on ice. When a run fails, DIAGNOSIS names the cause with numbers from the run, such as "stalled against a wall for 3.3 s, drawing 0.72 A". A search-based coach suggests the smallest fix, and component cards introduce each mechanic the first time it appears. There are 9 handpicked levels and 150 generated ones, all checked solvable.

## How the project meets the main technology requirement (Kiro)

- **Specs.** Requirements, design and tasks were written in Kiro before any code (`.kiro/specs/logo-robots/`, commit `143dab5`). The spec has 17 requirement groups with 145 numbered requirements and 55 tasks, all ticked. Every later feature went through the spec first: the coach (`be800e6`), power and bumpers (`7519a60`), the UX redesign (`096c456`), Watch demo on any level (R16), and the chapter themes and component cards (R17, tasks 51 to 55).
- **Steering.** `.kiro/steering/product.md`, `tech.md` and `design.md` set the rules the code follows: no build step, plain script tags, no DOM in logic files, a deterministic 60 Hz simulation, 7:1 text contrast, and decoration never drawn on the maze. Tests enforce them (`tests/nodom.test.js`, `tests/paths.test.js`, `tests/compat.test.js`, `tests/gui.test.js`).
- **Hooks.** `.kiro/hooks/run-tests-on-save.json` runs a fast subset of 282 tests on every `.js` save. `.kiro/hooks/run-level-tests-on-save.json` runs the level and generator tests when `levels.js` or `gen.js` is saved.
- **Custom agents.** Two read-only agents live in `.kiro/agents/`. `ux-reviewer` found a contradiction between the status line and DIAGNOSIS, which was fixed (`4e13b5f`, `.kiro/ux-review.md`). `spec-auditor` found missing tests and drift (`.kiro/spec-audit.md`, `ada0b21`, `7ca3034`).
- **MCP.** The simulator is an MCP server with three tools (`tools/sim-mcp/server.js`), registered in `.kiro/settings/mcp.json` and called through Kiro (`docs/mcp-proof.md`).
- **Testing.** 408 tests, including property-based tests with a seeded generator (`tests/helpers.js`), a fixture-sensitivity test (`tests/compat.sensitivity.test.js`), and headless-browser checks in `scripts/`.

Kiro powers were not used. `[YOU: say whether you used Kiro Crew, CLI or Web for this project.]`

## Kiro write-up

### Kiro IDE vs Crew vs CLI vs Web

- The app was built in Kiro IDE agent sessions: specs, code, tests, commits, headless-browser checks and docs. The agent worked from written task lists, committed after each item only when the full suite passed, and logged what it could not do in `.kiro/build-report.md`, `.kiro/overnight-report.md` and `.kiro/ux-report.md`.
- `[YOU: did you use Kiro Crew, Kiro CLI or Kiro Web for this project? Compare them with the IDE from your own experience, or say they were not used.]`

### Custom agents

- Both agents in `.kiro/agents/` are read-only: `tools: ["read"]`, `includeMcpJson: false`, `includePowers: false`, and rules that deny `fs_write` and `shell`.
- `ux-reviewer` (`09da587`) reviewed the screenshots in `docs/screenshots/ux2/after/`. It reported 15 findings, 1 High: the status line said OUT OF BATTERY while DIAGNOSIS named a stall as the root cause. That was fixed with a test (`4e13b5f`). Every finding and its response is in `.kiro/ux-review.md`.
- `spec-auditor` (`ff2ed26`) compared the spec with the code and tests. It found requirements without tests (A1, A2), documentation drift and a stale line in `docs/mcp-proof.md`. One finding (A3) was wrong: the test it said was missing exists. None was an app bug. Two tests were added (`ada0b21`), and the drift was fixed (`7ca3034`). Report: `.kiro/spec-audit.md`.

### Agent hooks

- `.kiro/hooks/run-tests-on-save.json` (`e6a4034`) runs tests when a `.js` file is saved. It first ran the whole suite. When the suite reached about 45 s, it was cut to a fast subset (`04a6baf`): 19 files and 282 tests. `tests/hooks.test.js` pins the list, and the full suite still runs before every commit.
- `.kiro/hooks/run-level-tests-on-save.json` (`6ea15b1`) runs the 5 level and generator test files when `levels.js` or `gen.js` is saved.
- `[YOU: add hook screenshots to docs/screenshots/hooks/ and describe what you saw.]`

### Spec-driven development vs vibe coding

- `.kiro/specs/logo-robots/` was written before any code (`143dab5`). Requirements use "When X, the system shall Y". The design holds the physics equations, constants, module interfaces and a tuning log that records every constant change with the old value, the new value and the reason.
- Every later feature went through the spec first. The last was R17 (chapter themes and component cards): its requirements, design section 19 and tasks 51 to 55 were written, together with the steering update, before the code.
- The spec auditor then checked the spec against the code, and the drift it found was fixed in the spec.
- `[YOU: where you worked spec-first and where you prompted more freely, and how they compared.]`

### Steering docs

- `.kiro/steering/product.md`, `tech.md` and `design.md` (`143dab5`), kept in step with later features. The latest additions are the chapter accent table and the rule that arena decoration stays outside the maze and never uses diagonal hatching.
- Rules that code and tests follow: no build step and plain script tags, so it works from `file://` and on GitHub Pages (`tests/paths.test.js`, `tests/smoke.test.js`); no DOM in logic files (`tests/nodom.test.js`); a deterministic 60 Hz simulation with a golden fixture that is never regenerated (`tests/compat.test.js`); 7:1 text contrast (`tests/gui.test.js` checks every chapter accent); a three-zone layout.

### MCP

- `tools/sim-mcp/server.js` (`ccfe953`) is the simulator as an MCP server over stdio, with `list_levels`, `run_program` and `suggest_fix`, tested in `tests/mcp.test.js`.
- `.kiro/settings/mcp.json` registers it as `node tools/sim-mcp/server.js`.
- Registering it from the agent was first blocked by a Kiro permission rule. Later all three tools were called through Kiro (2026-11-25). Both are recorded in `docs/mcp-proof.md`.

### Property-based testing

- No library: a seeded mulberry32 generator in `tests/helpers.js`, with the seed printed on failure.
- Properties cover the parser, the simulation, the coach, the generator over all 150 seeds, power and bumper, export, and the arena margin pattern (it never touches the maze).
- Sabotage checks: 10 of 11 deliberate code changes were caught by the properties. The new sensitivity test shows the golden fixture catches a 0.0001 change in battery capacity or cruise duty.
- Bugs found by tests: nested empty `repeat` loops could hang (`67aaf50`); a slipping wheel could brake a robot driving forward, and turns missed by up to 4 degrees (`dcce1fb`); 7.05 printed as "7.0" (`f3702b7`).

### Kiro powers

- Not used. No powers were installed or loaded for this project, and both custom agents set `includePowers: false`.

## Project story

### Inspiration

Logo taught a generation to program with a turtle that does exactly what it is told. Real robots do not: the same `forward 50` gives a different result on a flat battery or on ice. `[YOU: your own reason for building this.]`

### What it does

- A small Logo-style language (`forward`, `back`, `left`, `right`, `wait`, `repeat`, `power`, `until-bump`, `if wall-ahead`, `if bumped`) with friendly, line-numbered errors.
- A deterministic 60 Hz simulation of a two-wheeled robot: torque falls with speed, a stall draws maximum current, the battery sags and drains, wheels slip when they ask for more force than friction allows, plus walls, a distance sensor and a front bumper.
- 9 handpicked levels in 3 chapters (Basics; Grip and Power; Bumpers, with 3 layouts each), each with its own colour theme, and Challenge Mode with 150 generated levels.
- DIAGNOSIS explains a failure with numbers from the run and marks where it happened. TELEMETRY graphs speed, motor current and battery level.
- The Auto-Fix Coach searches small numeric edits, simulates each one, and shows the smallest passing change as a diff and a dashed path.
- Component cards introduce each mechanic (motors and battery, ice, power, the wall-ahead sensor, the bumper, layouts, generated levels) the first time a level uses it. Each card has a diagram drawn in code and a "Try this line" button with UNDO.
- Watch demo tours the current level. Next level appears after a pass, and the header counts "Levels passed N/9".
- Export to C++ or MicroPython, with uncalibrated timing constants and hardware notes.

### How we built it

Plain HTML, CSS and JavaScript with no dependencies and no build step, written spec-first in Kiro IDE with steering rules, save hooks, two read-only review agents and the simulator as an MCP server. 408 tests run on Node's built-in runner, and headless-browser scripts drive the real page. `[YOU: your own part: decisions you made, what you reviewed, what you changed by hand.]`

### Challenges

- Making the physics matter: ice first had no effect on one level, so level 6 was redesigned and the limits were tuned by simulation until full power fails and the taught fix passes (`acead14`, `0f22173`).
- Text that matches the data: generated titles miscounted icy patches on 61 of 150 seeds. Titles are now counted from the map, and a test checks all 150.
- Fitting everything on a 1366x768 screen without scrolling. A visual audit at 7 sizes and zoom levels caught the cases that broke, the latest being a header that wrapped once the chapter badge was added.
- `[YOU: the challenges you found hardest.]`

### Accomplishments

- Every generated level is solvable, checked by a test over all 150 seeds.
- New features never changed old behavior: 162 recorded runs and 20 coach results still match byte for byte, and a test shows that a change of 0.0001 would be caught.
- 0 of 126 audited screen states have layout or contrast issues.
- `[YOU: what you are proudest of.]`

### What we learned

`[YOU: what you learned.]`

### What is next

`[YOU: your plans. Ideas the repository points to: run the exported code on a real robot and calibrate it; faster tours or shorter routes for the longest ice seeds; more chapters.]`

### What users said

`[YOU: what real users said, if anyone tried it. Leave this out if no one did. Nothing here is invented.]`

### Limitations

- The battery is scaled for a demo (a few coulombs), so it runs flat within seconds.
- The wheel inertia is about 20 times a real wheel's, for numerical stability at 60 Hz.
- The exported code is uncalibrated and has not been run on a real robot.
- 2D only, desktop only, no sound.
- The coach is search-based planning over small edits, not a language model. It cannot add missing commands.
- No classroom testing has been done, so there are no claims about learning results.

## Testing steps for judges

1. Open https://pa-101.github.io/logo-for-robots/ in a desktop browser and press **Watch demo** under the editor (about 20 s on level 1; it stays on your level).
2. Click JUMP TO **Grip and Power 4-6** and press **RUN**. Read DIAGNOSIS: the wheels slip on the ice. Press **SUGGEST A FIX**, then **APPLY FIX**, then **RUN**.
3. Click JUMP TO **Bumpers 7-9** and press **RUN**: `A PASS  B FAIL  C FAIL`. Replace `forward 150` with `until-bump` and `back 15` on a new line, and RUN again.
4. On any level with a "New: ..." banner, click **learn more**, then **Try this line** and **UNDO**. **COMPONENTS** reopens every card.
5. Click JUMP TO **Challenge 150**, press **Run instantly**, then **NEXT** for another seed. Finally, click **Export code** and switch LANGUAGE to MicroPython.

## Built with

JavaScript, HTML5 Canvas, CSS, Node.js (built-in test runner), Kiro IDE, Model Context Protocol (MCP), GitHub Pages, Chrome DevTools Protocol (headless-browser checks).

## Gallery

All in `docs/screenshots/gallery/`, 1920x1080, each from a fresh browser profile:

1. `1-ice-slip.png`: Level 4 at full power. The wheels slip on ice, and DIAGNOSIS shows the force they asked for (4.48 N) against the grip limit (0.78 N).
2. `2-coach-fix.png`: The Auto-Fix Coach on the level 4 starter: a one-line diff and the dashed suggested path.
3. `3-bumper-layouts.png`: Level 7 with a measured distance: `A PASS  B FAIL  C FAIL`.
4. `4-challenge-150.png`: Challenge 150, a generated level with 10 turns and 2 icy patches, in the violet Challenge theme.
5. `5-pass-next-level.png`: A pass on level 1, with the burst in the goal, the Next level button and "Levels passed 1/9".
6. `6-component-card.png`: The ice patches card: one sentence, a diagram drawn in code, and "Try this line".

## Devpost fields

| Field | Value |
|---|---|
| Project name | Logo for Robots |
| Tagline | Logo, revived, to show why real robots miss the goal |
| Elevator pitch | See "Elevator pitch" above |
| About the project | The project story above |
| Built with | See "Built with" above |
| Try it out links | https://pa-101.github.io/logo-for-robots/ and https://github.com/PA-101/logo-for-robots |
| Video demo link | `[YOU: YouTube URL]` |
| Image gallery | The 6 images in `docs/screenshots/gallery/` |
| Category | Resurrection |
| How the project meets the Kiro requirement | See that section above |
| Kiro write-up | See "Kiro write-up" above |
| `.kiro` directory public in the repo | Yes: `.kiro/specs`, `.kiro/steering`, `.kiro/hooks`, `.kiro/agents` and `.kiro/settings/mcp.json` are committed |
| Open-source license | MIT (`LICENSE`) |
| Team members | `[YOU: names]` |
| Country and eligibility details | `[YOU: fill in]` |
| User feedback | `[YOU: what real users said, or leave empty]` |
| Blog or social post links | `[YOU: links, if you post]` |

## Facts for blog and social posts

- Logo, the 1960s turtle language, revived to teach how real robots behave.
- A deterministic 60 Hz simulation of a two-wheeled robot: motor torque, stall current, battery sag, wheel slip, bumper and distance sensor.
- 9 handpicked levels in 3 colour-themed chapters, plus 150 generated levels, each checked solvable by a test.
- DIAGNOSIS explains failures with numbers from the run, for example "stalled against a wall for 3.3 s, drawing 0.72 A".
- A search-based coach (not AI) suggests the smallest numeric fix and shows it as a dashed path.
- 7 component cards introduce motors and battery, ice, power, the wall-ahead sensor, the bumper, layouts and generated levels, with diagrams drawn in code.
- Exports to C++ or MicroPython (uncalibrated, not tested on hardware).
- Built spec-first in Kiro: 17 requirement groups, 55 tasks, 3 steering files, 2 save hooks, 2 read-only review agents, and the simulator as an MCP server.
- 408 tests with no dependencies, including property-based tests with a seeded generator. 10 of 11 deliberate bugs were caught, and a test shows the fixture catches a 0.0001 change.
- No build step and no backend: works from `file://` and GitHub Pages.

## Placeholders to fill in

- `[YOU: say which of Kiro Crew, CLI and Web you used]` (fact-check m, the Kiro requirement section, the write-up)
- `[YOU: hook screenshots and what you saw]`
- `[YOU: where you worked spec-first and where you prompted freely]`
- `[YOU: your own reason for building this]`
- `[YOU: your own part]`
- `[YOU: the challenges you found hardest]`
- `[YOU: what you are proudest of]`
- `[YOU: what you learned]`
- `[YOU: your plans]`
- `[YOU: what real users said]` (project story and the User feedback field)
- `[YOU: YouTube URL]`
- `[YOU: team member names]`
- `[YOU: country and eligibility details]`
- `[YOU: blog or social links]`
