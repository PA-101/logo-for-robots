# Devpost: final content

Every statement here was checked against the repository on 2026-12-01 (branch `overnight`). `[YOU: ...]` marks things only you can write or confirm.

## Fact-check

| Item | Claim | Status | Evidence |
|---|---|---|---|
| a | 9 handpicked levels in 3 chapters, plus 150 generated levels, all solvable | VERIFIED | `tests/levels.chapters.test.js` "there are 9 levels in 3 chapters, ids 1 to 9 in order". `tests/gen.property.test.js` "property: every generated reference passes with at least 25 percent margin in time and charge" runs all 150 seeds. `tests/levels.tuning.test.js` "every reference passes every layout using at most 75 percent of time and battery" covers the 9 handpicked levels. |
| b | Spec size | VERIFIED | `.kiro/specs/logo-robots/requirements.md`: 16 requirement groups (R1 to R16), 136 numbered requirements. `tasks.md`: 50 tasks, 50 ticked. |
| c | Three steering files | VERIFIED | `.kiro/steering/product.md`, `tech.md`, `design.md`. |
| d | Two hooks; save-hook subset | VERIFIED | `.kiro/hooks/run-tests-on-save.json` runs 19 test files on any `.js` save: 282 tests in 5.6 to 5.9 s, measured on 2026-12-01 on battery power (about 3 s on AC). `.kiro/hooks/run-level-tests-on-save.json` runs 5 level and generator test files when `levels.js` or `gen.js` is saved. `docs/screenshots/hooks/` holds only a README, no screenshots yet. |
| e | Two custom agents | VERIFIED | `ux-reviewer` (`.kiro/agents/ux-reviewer.md`): 15 findings, 1 High (the status line said OUT OF BATTERY while DIAGNOSIS named a stall), fixed with a test in `4e13b5f`; all findings and responses in `.kiro/ux-review.md`. `spec-auditor` (`.kiro/agents/spec-auditor.md`): requirements without tests (A1, A2, fixed by 2 tests in `ada0b21`), documentation drift (fixed in `7ca3034`), one stale line in `docs/mcp-proof.md`. Finding A3 was wrong: the test it said was missing exists. No finding was an app bug. Report in `.kiro/spec-audit.md`. |
| f | sim-mcp: 3 tools, registered, called through Kiro | VERIFIED | `tools/sim-mcp/server.js` has `list_levels`, `run_program`, `suggest_fix`; `.kiro/settings/mcp.json` registers `node tools/sim-mcp/server.js`; the calls through Kiro on 2026-11-25 are in `docs/mcp-proof.md` under "Through Kiro"; `tests/mcp.test.js` tests it over stdio. |
| g | Property tests and random inputs | VERIFIED | No fast-check and no other library. A seeded mulberry32 generator in `tests/helpers.js` prints its seed on failure. Property tests are in `lang.property.test.js`, `sim.property.test.js`, `coach.property.test.js`, `gen.property.test.js`, plus property tests inside `lang.bumper.test.js`, `sim.bumper.test.js`, `export.test.js` and `export.micropython.test.js`. |
| h | Mutation checks | VERIFIED | Task 9: 4 deliberate changes to `sim.js`, 3 caught. Task 16: 3 changes to `coach.js`, 3 caught. Task 22: 4 changes to `sim.js`, 4 caught. Total 10 of 11 caught (recorded in `docs/kiro-writeup-notes.md`). |
| i | Compatibility fixture | VERIFIED (counts), WRONG (0.0001 test) | `tests/fixtures/golden-runs.json` has 162 recorded runs and 20 coach results, compared byte for byte by `tests/compat.test.js` (no tolerance). There is no "0.0001 sensitivity test" in the repository; do not claim one. |
| j | Tests and browser checks | VERIFIED | 391 tests in 36 test files (`node --test tests/`). Soak: 55 of 55 checks (`scripts/e2e-soak.js`). Visual audit: 16 states in 7 window sizes and zoom levels, 0 of 112 with issues (`scripts/audit.js`). |
| k | Export targets | VERIFIED, with limits | C++ and MicroPython (`export.js`). Tested: fixed expected output for 5 samples per target (`tests/export.test.js`, `tests/export.micropython.test.js`), no brand names, never throws. The MicroPython samples compile and run under CPython with stand-in hardware modules. The C++ samples compile with g++ (`scripts/check-export-compiles.js`, a script, not part of `npm test`). NOT tested: any real robot or microcontroller. Timing constants are uncalibrated. |
| l | Static site, Watch demo, Run instantly, budgets | VERIFIED | No backend and no network calls; `index.html` loads `style.css` and 9 scripts by relative path (`tests/paths.test.js`, `tests/smoke.test.js`); works from `file://` and GitHub Pages. Watch demo tours the current level or seed (level 1 about 19 s, level 4 and seed 75 about 28 s, `scripts/e2e-demo.js`); runs longer than 40 s are shown at once with a caption; your program comes back afterwards. Run instantly gives the same result as RUN (`tests/instant.test.js`). Timing budgets in tests scale with machine speed (`tests/perf-budget.js`). |
| m | Powers, Crew, CLI | VERIFIED (powers), UNVERIFIABLE (Crew, CLI, Web) | No powers are installed or referenced; both agents set `includePowers: false`. Nothing in the repository shows whether Crew, CLI or Web was used. `[YOU: say which you used]` |
| n | Dates and outside code | VERIFIED | First commit `b08ad93` on 2026-11-22 ("Initial commit"), after the 2026-10-30 start; 112 commits on `overnight`, counting the commit that adds this file. No third-party code, fonts or images: no dependencies in `package.json`, system monospace fonts only, everything drawn on canvas or with CSS. All PNGs are screenshots of the app. LICENSE: MIT, "Copyright (c) 2026 Pranav Anand". |
| o1 | "physics-based simulation" | VERIFIED, with care | `sim.js` models motor torque and current, battery sag and drain, friction-limited slip and wall contact at a fixed 60 Hz. It is simplified (scaled battery, heavy wheels), so say "simplified" next to it. |
| o2 | "verified solvable by construction and by test" | VERIFIED | Each generated level's reference program comes from the same path that carves the map (`gen.js`), and the test in item a runs all 150. |
| o3 | "a search-based coach suggests the smallest fix" | VERIFIED, with limits | `coach.js` tries small numeric edits (and inserting `power` or `wait`), simulates each one and returns the smallest passing change. It may find none, and it cannot add missing commands. |
| o4 | "free to run" | VERIFIED | A static page with no accounts, no install and no server; MIT licensed. |
| o5 | "built with Kiro: specs, steering, hooks, custom agents, an MCP server and property-based tests" | VERIFIED | See items b to g. The property-based tests use a hand-written generator, not a Kiro feature. |

## Tagline

Logo, revived, to show why real robots miss the goal

(52 characters)

## Elevator pitch

Write 1960s Logo and a simulated robot runs it with motors, a battery and slipping wheels. When it fails, you see why in real numbers, and a search-based coach suggests the smallest fix.

(186 characters, counted with node)

## Pitch (about 120 words)

Beginners learn programming with a perfect turtle: `forward 50` always moves exactly 50. Real robots do not. Logo for Robots brings back Logo, the 1960s turtle language, and runs each program on a simplified physics-based simulation of a two-wheeled robot. Motors lose torque as they speed up, a stalled motor draws its maximum current, the battery sags and runs flat, and wheels slip on ice. When a run fails, DIAGNOSIS names the cause with numbers from the run, such as "stalled against a wall for 3.3 s, drawing 0.72 A". A search-based coach suggests the smallest fix. There are 9 handpicked levels in 3 chapters and 150 generated levels, verified solvable by construction and by test. It runs free in any desktop browser.

## How the project meets the main technology requirement (Kiro)

- **Specs.** Requirements, design and tasks were written in Kiro before any code (`.kiro/specs/logo-robots/`, commit `143dab5`). The spec has 16 requirement groups with 136 numbered requirements and 50 tasks, all ticked. Every later feature went through the spec first, for example the coach (`be800e6`), power and bumpers (`7519a60`), the UX redesign (`096c456`) and Watch demo on any level (R16).
- **Steering.** `.kiro/steering/product.md`, `tech.md` and `design.md` set the rules the code follows: no build step, plain script tags, no DOM in logic files, a deterministic 60 Hz simulation, 7:1 text contrast. Tests enforce them (`tests/nodom.test.js`, `tests/paths.test.js`, `tests/compat.test.js`).
- **Hooks.** `.kiro/hooks/run-tests-on-save.json` runs a fast test subset (282 tests, about 6 s on battery) on every `.js` save; `.kiro/hooks/run-level-tests-on-save.json` runs the level and generator tests when `levels.js` or `gen.js` is saved.
- **Custom agents.** Two read-only agents in `.kiro/agents/`. `ux-reviewer` reviewed screenshots and found a contradiction between the status line and DIAGNOSIS, which was fixed (`4e13b5f`, `.kiro/ux-review.md`). `spec-auditor` compared the spec with the code and found missing tests and drift (`.kiro/spec-audit.md`, `ada0b21`, `7ca3034`).
- **MCP.** The simulator is an MCP server with three tools (`tools/sim-mcp/server.js`), registered in `.kiro/settings/mcp.json` and called through Kiro (`docs/mcp-proof.md`).
- **Testing.** 391 tests, including property-based tests with a seeded generator (`tests/helpers.js`), and headless-browser checks in `scripts/`.

Kiro powers were not used. `[YOU: say whether you used Kiro Crew, CLI or Web for this project.]`

## Kiro write-up

### Kiro IDE vs Crew vs CLI vs Web

- The app was built in Kiro IDE agent sessions: specs, code, tests, commits, headless-browser checks and docs. The agent worked from written task lists, committed after each item only when the full suite passed, and logged what it could not do in `.kiro/build-report.md`, `.kiro/overnight-report.md` and `.kiro/ux-report.md`.
- `[YOU: did you use Kiro Crew, Kiro CLI or Kiro Web for this project? Compare them with the IDE from your own experience, or say they were not used.]`

### Custom agents

- Both agents in `.kiro/agents/` are read-only: `tools: ["read"]`, `includeMcpJson: false`, `includePowers: false`, and rules that deny `fs_write` and `shell`.
- `ux-reviewer` (`09da587`) reviewed the screenshots in `docs/screenshots/ux2/after/`. It reported 15 findings, 1 High: the status line said OUT OF BATTERY while DIAGNOSIS named a stall as the root cause. That was fixed with a test (`4e13b5f`). Every finding and its response is in `.kiro/ux-review.md`.
- `spec-auditor` (`ff2ed26`) compared the spec with the code and tests. It found requirements without tests (A1, A2), documentation drift and a stale line in `docs/mcp-proof.md`. One finding (A3) was wrong: the test it said was missing exists. None was an app bug. Two tests were added (`ada0b21`) and the drift was fixed (`7ca3034`). Report: `.kiro/spec-audit.md`.

### Agent hooks

- `.kiro/hooks/run-tests-on-save.json` (`e6a4034`) runs tests when a `.js` file is saved. It first ran the whole suite. When the suite reached about 45 s, it was cut to a fast subset (`04a6baf`): 19 files, 282 of the 391 tests, about 6 s on battery. `tests/hooks.test.js` pins the list. The full suite still runs before every commit.
- `.kiro/hooks/run-level-tests-on-save.json` (`6ea15b1`) runs the 5 level and generator test files when `levels.js` or `gen.js` is saved.
- `[YOU: add hook screenshots to docs/screenshots/hooks/ and describe what you saw.]`

### Spec-driven development vs vibe coding

- `.kiro/specs/logo-robots/` was written before any code (`143dab5`). Requirements use "When X, the system shall Y". The design holds the physics equations, constants, module interfaces and a tuning log that records every constant change with the old value, the new value and the reason.
- Every later feature went through the spec first: the coach (`be800e6`); power, bumpers, chapters and Challenge Mode (`7519a60`); tasks 33 to 38 (`53f7136`); the UX redesign R15 with tasks 39 to 50 (`096c456`); Watch demo on any level (R16).
- The spec auditor then checked the spec against the code, and the drift it found was fixed in the spec.
- `[YOU: where you worked spec-first and where you prompted more freely, and how they compared.]`

### Steering docs

- `.kiro/steering/product.md`, `tech.md` and `design.md` (`143dab5`), kept in step with later features.
- Rules that code and tests follow: no build step and plain script tags, so it works from `file://` and on GitHub Pages (`tests/paths.test.js`, `tests/smoke.test.js`); no DOM in logic files (`tests/nodom.test.js`); a deterministic 60 Hz simulation with a golden fixture that is never regenerated (`tests/compat.test.js`); 7:1 text contrast; a three-zone layout.
- The visual audit showed that the steering's own red failed the 7:1 rule as text, so a text tint was added to the palette (`e47db6b`).

### MCP

- `tools/sim-mcp/server.js` (`ccfe953`) is the simulator as an MCP server over stdio with `list_levels`, `run_program` and `suggest_fix`, tested in `tests/mcp.test.js`.
- `.kiro/settings/mcp.json` registers it as `node tools/sim-mcp/server.js`.
- Registering it from the agent was first blocked by a Kiro permission rule; later all three tools were called through Kiro (2026-11-25). Both are recorded in `docs/mcp-proof.md`.

### Property-based testing

- No library: a seeded mulberry32 generator in `tests/helpers.js`, with the seed printed on failure.
- Properties cover the parser (`tests/lang.property.test.js`), the simulation (`tests/sim.property.test.js`), the coach (`tests/coach.property.test.js`), the generator over all 150 seeds (`tests/gen.property.test.js`), power and bumper, and export.
- Deliberately broken code was run to check that the properties can fail: 10 of 11 changes were caught (task 9: 3 of 4; task 16: 3 of 3; task 22: 4 of 4).
- Bugs found by tests: nested empty `repeat` loops could hang (`67aaf50`); a slipping wheel could brake a robot driving forward and turns missed by up to 4 degrees (`dcce1fb`); 7.05 printed as "7.0" (`f3702b7`).

### Kiro powers

- Not used. No powers were installed or loaded for this project, and both custom agents set `includePowers: false`.

## Project story

### Inspiration

Logo taught a generation to program with a turtle that does exactly what it is told. Real robots do not: the same `forward 50` gives a different result on a flat battery or on ice. `[YOU: your own reason for building this.]`

### What it does

- A small Logo-style language (`forward`, `back`, `left`, `right`, `wait`, `repeat`, `power`, `until-bump`, `if wall-ahead`, `if bumped`) with friendly, line-numbered errors.
- A deterministic 60 Hz simulation of a two-wheeled robot: torque falls with speed, a stall draws maximum current, the battery sags and drains, wheels slip when they ask for more force than friction allows, plus walls, a distance sensor and a front bumper.
- 9 handpicked levels in 3 chapters (Basics; Grip and Power; Bumpers, with 3 layouts each) and Challenge Mode with 150 generated levels.
- DIAGNOSIS explains a failure with numbers from the run and marks where it happened on the map. TELEMETRY graphs speed, motor current and battery level.
- The Auto-Fix Coach searches small numeric edits, simulates each one, and shows the smallest passing change as a diff and a dashed path, with APPLY FIX and UNDO. A progress bar and Cancel show while it searches.
- Watch demo tours the current level. Next level appears after a pass, and passed levels get a "✓ passed" mark.
- Export to C++ or MicroPython with uncalibrated timing constants and hardware notes.

### How we built it

Plain HTML, CSS and JavaScript with no dependencies and no build step, written spec-first in Kiro IDE with steering rules, save hooks, two read-only review agents and the simulator as an MCP server. 391 tests run on Node's built-in runner, and headless-browser scripts check the real page. `[YOU: your own part: decisions you made, what you reviewed, what you changed by hand.]`

### Challenges

- Making the physics matter: ice first had no effect on one level, so level 6 was redesigned and limits were tuned by simulation until full power fails and the taught fix passes (`acead14`, `0f22173`).
- Text that matches the data: generated titles miscounted icy patches on 61 of 150 seeds. Titles are now counted from the map, and a test checks all 150.
- Fitting everything on a 1366x768 screen without scrolling, checked by a visual audit at 7 sizes and zoom levels.
- `[YOU: the challenges you found hardest.]`

### Accomplishments

- Every generated level is solvable, checked by a test over all 150 seeds.
- New features never changed old behavior: 162 recorded runs and 20 coach results still match byte for byte.
- 0 of 112 audited screen states with layout or contrast issues.
- `[YOU: what you are proudest of.]`

### What we learned

`[YOU: what you learned.]`

### What is next

`[YOU: your plans. Ideas the repository points to: run the exported code on a real robot and calibrate it; faster tours or shorter routes for the longest ice seeds; more chapters.]`

### Limitations

- The battery is scaled for a demo (a few coulombs), so it runs flat within seconds.
- The wheel inertia is about 20 times a real wheel's, for numerical stability at 60 Hz.
- The exported code is uncalibrated and has not been run on a real robot.
- 2D only, desktop only, no sound.
- The coach is search-based planning over small edits, not a language model. It cannot add missing commands.
- No classroom testing has been done, so there are no claims about learning results.

## Testing steps for judges

1. Open https://pa-101.github.io/logo-for-robots/ in a desktop browser and press **Watch demo** under the editor (about 20 s on level 1).
2. Click JUMP TO **Grip and Power 4-6** and press **RUN**. Read DIAGNOSIS: the wheels slip on the ice. Press **SUGGEST A FIX**, then **APPLY FIX**, then **RUN**.
3. Click JUMP TO **Bumpers 7-9** and press **RUN**: `A PASS  B FAIL  C FAIL`. Replace `forward 150` with `until-bump` and `back 15` on a new line, and RUN again.
4. Click JUMP TO **Challenge 150**, read the title counted from the map, press **Run instantly**, then **NEXT** for another seed.
5. Click **Export code**, switch LANGUAGE to MicroPython, and open HARDWARE NOTES.

## Built with

JavaScript, HTML5 Canvas, CSS, Node.js (built-in test runner), Kiro IDE, Model Context Protocol (MCP), GitHub Pages, Chrome DevTools Protocol (headless-browser checks).

## Screenshots

All in `docs/screenshots/ux2/after/1366x768@100/`:

1. `fail-slip.png`: Level 4 at full power. The wheels slip on ice and DIAGNOSIS shows the force they asked for (4.48 N) against the grip limit (0.78 N).
2. `coach.png`: the Auto-Fix Coach's suggestion on level 1, a one-number diff (`forward 50` to `forward 100`) and a dashed suggested path.
3. `fail-layout.png`: Level 7 with a measured distance: `A PASS  B FAIL  C FAIL`, because the robot cannot know how long the corridor is.
4. `challenge.png`: Challenge 150, a generated level with 10 turns and 2 icy patches, described from the map.
5. `pass.png`: a pass on level 1, with the Next level button and the "✓ passed" mark in the level picker.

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
| Image gallery | The 5 screenshots above |
| Category | Resurrection |
| How the project meets the Kiro requirement | See that section above |
| Kiro write-up | See "Kiro write-up" above |
| `.kiro` directory public in the repo | Yes: `.kiro/specs`, `.kiro/steering`, `.kiro/hooks`, `.kiro/agents`, `.kiro/settings/mcp.json` are committed |
| Open-source license | MIT (`LICENSE`) |
| Team members | `[YOU: names]` |
| Country and eligibility details | `[YOU: fill in]` |
| Blog or social post links | `[YOU: links, if you post]` |

## Facts for blog and social posts

- Logo, the 1960s turtle language, revived to teach how real robots behave.
- A deterministic 60 Hz simulation of a two-wheeled robot: motor torque, stall current, battery sag, wheel slip, bumper and distance sensor.
- 9 handpicked levels in 3 chapters, plus 150 generated levels, each checked solvable by a test.
- DIAGNOSIS explains failures with numbers from the run, for example "stalled against a wall for 3.3 s, drawing 0.72 A".
- A search-based coach (not AI) suggests the smallest numeric fix and shows it as a dashed path.
- Exports to C++ or MicroPython (uncalibrated, not tested on hardware).
- Built spec-first in Kiro: 16 requirement groups, 50 tasks, 3 steering files, 2 save hooks, 2 read-only review agents, the simulator as an MCP server.
- 391 tests with no dependencies; property-based tests with a seeded generator; 10 of 11 deliberate bugs caught.
- No build step, no backend: works from `file://` and GitHub Pages.

## Placeholders to fill in

- `[YOU: say which of Kiro Crew, CLI and Web you used]` (fact-check m, Kiro requirement section, write-up)
- `[YOU: hook screenshots and what you saw]`
- `[YOU: where you worked spec-first and where you prompted freely]`
- `[YOU: your own reason for building this]`
- `[YOU: your own part]`
- `[YOU: the challenges you found hardest]`
- `[YOU: what you are proudest of]`
- `[YOU: what you learned]`
- `[YOU: your plans]`
- `[YOU: YouTube URL]`
- `[YOU: team member names]`
- `[YOU: country and eligibility details]`
- `[YOU: blog or social links]`
