# Kiro write-up notes

Facts for a write-up about how Kiro was used on Logo for Robots. Only things that happened are listed. Commit hashes refer to `main`, and test counts are from `node --test tests/` at that commit.

## Specs (requirements, design, tasks)

- `.kiro/specs/logo-robots/` was written before any code (`143dab5`). Requirements are in "When X, the system shall Y" form. The design has the physics equations, constants and module interfaces. Tasks are a numbered build order.
- Every later feature went through the spec first: the coach (`be800e6`); power, bumper, chapters and Challenge Mode (`7519a60`); the 17 s until-bump limit and tasks 33 to 38 (`53f7136`); the power-first coach rule R8.18 (`c0da5f7`).
- The design's tuning log (section 10) records every constant change with old value, new value and reason (`994b2e8`, `acead14`). That includes the one test wording the user authorized changing (level 6, `acead14`).
- 38 tasks were planned. Task 14 (final check) was moved to the end.

## Steering

- `product.md`, `tech.md` and `design.md` in `.kiro/steering/` (`143dab5`), updated with the feature specs (`7519a60`, `53f7136`) and the visual audit (`e47db6b`).
- They decided concrete things: no build step and plain script tags (the app works from `file://` and on GitHub Pages); no DOM access in logic files; fixed 60 Hz deterministic simulation; colours and the 7:1 contrast rule.
- The Part 4 audit found the steering's own failure red (`#ff3b30`) at 5.4 to 5.7:1 as text, below its own 7:1 rule. A text tint (`#ff8a80`) was added to the steering table (`e47db6b`).

## Hooks

- `.kiro/hooks/run-tests-on-save.json` (`e6a4034`) runs tests when a `.js` file is saved. It ran the whole suite at first. Once that took about 45 s, it was changed to a fast subset that runs in about 3 s (281 of 363 tests then, 282 of 383 now; the README lists the files). The full suite is run before each commit.
- `.kiro/hooks/run-level-tests-on-save.json` (`6ea15b1`) runs the level and generator tests when `levels.js` or `gen.js` is saved. A test checks both files and the matcher.
- The IDE chat shows 'N hooks triggered' on agent edits; screenshots are in docs/screenshots/hooks/.
- All test counts in these notes come from explicit `node --test tests/` runs by the agent.

## Property-based testing

- No library: a seeded mulberry32 generator in `tests/helpers.js`, with the seed printed on failure.
- Property tests: parser (`a8b01ec`, 9 properties over thousands of random inputs), simulation (`b4d0a1b`), coach (`3a3e0fc`), power and bumper (`2171aec`, including the 17 s until-bump limit), generator over all 150 seeds (`c077734`), export (`b2ba311`), UI helpers.
- To check that the properties can fail, deliberately broken versions of the code were run against them: 4 changes to `sim.js` for task 9 (3 caught), 3 to `coach.js` for task 16 (all caught), and 4 to `sim.js` for task 22 (all caught).

### Bugs the tests found

| Bug | Found by | Commit |
|---|---|---|
| Nested empty `repeat` loops were accepted and could hang the simulation | parser unit test | `67aaf50` |
| A slipping wheel could lag the ground, so friction braked a robot that was driving forward | physics unit test | `dcce1fb` |
| Turns missed by up to 4 degrees | physics unit test | `dcce1fb` |
| 7.05 printed as "7.0" (binary rounding) | explain unit test | `f3702b7` |
| Nothing new: the simulation property tests passed first time | property tests | `b4d0a1b` |

Several failing tests were mistakes in the tests themselves, not the app. These were fixed and recorded in the build report: a generator comment that swallowed a `]` (task 4), a telemetry setup that ended too early (task 10), a side-wall setup and a back-to-back until-bump measurement (task 22), a power-first test that branched on its own result (rewritten), and an "again" check that matched "against" (Part 1).

### Problems found by the agent's own checks, not by unit tests

No separate review agent was run. These came from the agent's screenshots, exploration scripts and audit script:

| Problem | How it was found | Commit |
|---|---|---|
| PASS panel flashed red; battery line lost its dashes | headless-Chrome screenshots | `8daf299` |
| Readout text ran past the panel border | screenshot | `5b9ddc4` |
| Level 6: full power passed, and ice friction had no effect at all on the old map | exploration scripts before writing the task 26 tests | `acead14` |
| "a 11.5 m corridor" | reading the generator output | `573191d` |
| Horizontal scrollbar at 1280/1366 px and at 125%/150% zoom; 3.7:1 line-number contrast; 5.4:1 failure-text contrast; "ARENALEVEL" header | `scripts/audit.js` (98 states) plus looking at screenshots | `e47db6b` |
| A wrong claim in an earlier summary (that level 4 passed at full power; it ran its battery flat) | re-measuring for task 26 | corrected in the conversation |

## Overnight runs on the `overnight` branch

Both runs worked unattended from a written list, committed after each item only when the full suite passed, and pushed only to `origin overnight`. `main` was not touched.

### Run 1: polish (`ed9ca9a` to `ab51f10`, 321 tests at the end)

| Item | What happened | Found by |
|---|---|---|
| Bumper levels showed layout A in the graph while the panel explained layout B | Fixed: one layout everywhere; the all-layouts line quotes the slowest layout (`ed9ca9a`) | user report, confirmed in the browser |
| Coach diff wrapped awkwardly | Fixed: changed lines plus one line of context (`b2879a2`) | user report |
| Level 4 battery sensitivity | A 0.05 C scan found a second sudden jump in charge use (x1.0 friction, 3.30 to 3.35 C) that the earlier tuning had missed; the old 3.5 C sat 0.15 C above it. Moved to 4.0 C (`0f22173`) | exploration script |
| Flaky tests | 5 consecutive full runs, 318 of 318 each time, no test changed result (`6e6392b`) | repeated runs |
| Relative paths | All 10 references relative and case-exact; new test (`93c3730`) | new test (nothing was wrong) |
| Leftover browsers | 0 at the end; 32 old profile folders from the earlier session found in the system temp folder and left alone (outside the repo) | process check |

### Run 2: UX and hardware (`8e565a3` to the docs commit)

- A first-time-judge walkthrough script (`.scratch`, then `scripts/e2e-ux.js`) ran at 1366x768 and 1920x1080 and wrote 13 findings into `.kiro/ux-report.md` before any fix (`8e565a3`). The High findings:
  - switching level kept the previous level's program;
  - APPLY FIX left the old failure on screen and had no undo;
  - there was no instruction near RUN.
- All 13 were fixed in `e93671a`. They are checked by 7 new unit tests of pure helpers and 25 browser checks, which pass at both sizes.
- MicroPython export and hardware notes (`ddc4349`). The 5 MicroPython samples were compiled with `py_compile` and run end to end under CPython with stand-in `machine` and `time` modules. That ran inside `node --test` on this machine, because Python 3 is installed.
- 339 tests at the end of run 2.

### What tests found versus what scripts and screenshots found (both runs)

- **Tests found no app bugs in either overnight run.** Every new test was written together with its fix and passed on the first full run. The 5 repeated runs found no flaky test.
- **Scripts and screenshots found:**
  - all 13 UX findings (walkthrough script);
  - the second level 4 jump (scan script);
  - that headless Chrome keeps a page `hidden` after freeze and resume, so resuming a hidden tab could not be verified (script limitation, logged);
  - two problems in my own browser scripts: a `window` return value that could not be serialised, and a log file still held by an earlier run.

### Run 3: UX redesign (`096c456` to the docs commit)

- Spec first: requirement R15, design section 16 and tasks 39 to 50 (`096c456`), then new layout rules in `.kiro/steering/design.md` (`db892fd`).
- A read-only custom agent, `.kiro/agents/ux-reviewer.md` (`09da587`): it can only read files and look at screenshots. It was run once at the end, on the after screenshots; its findings are in `.kiro/ux-review.md`.
- Before changing anything, the agent checked three claims against the code, and all three were true:
  - the readout said "slip no" at the end of runs that had slipped;
  - generated titles miscounted slick or icy patches on 61 of 150 seeds, and every objective called a turning route a "corridor";
  - levels 2 to 9 started with comment-only programs.
- Built:
  - one status line with "slips so far";
  - level text counted from the map;
  - failing starters on every level;
  - three zones with DIAGNOSIS and TELEMETRY tabs, one guide line, and a commands popover;
  - clickable causes that ring the robot's position;
  - a slip force bar;
  - the coach's dashed suggested path.
- 358 tests at the end (`c53d678`; recounted in the final run). The suite now takes about 45 s, mostly the coach fixing starters on long ice seeds; that check samples 14 seeds instead of all 150.

### What tests found versus what scripts and screenshots found (run 3)

- **Tests found no app bugs in run 3.** Nine existing tests failed (1 in `objectives.test.js`, 8 in `ui.test.js`), and each failure was a requirement change that had been asked for (old labels, the old accordion, the old grid, the comment-only starters, the "corridor" wording). Each was replaced by an equally strict assertion of the new requirement and logged in `.kiro/ux-report.md`.
- **Scripts found:**
  - the 61 wrong patch counts and the corridor wording (a one-off check script, before any test existed);
  - seeds 107 and 132, where the robot reaches the goal before the last command runs, so shortening that command cannot make a failing starter (a one-off script; the test now covers all 150 seeds);
  - vertical page scroll at 1366x768 on level 7, at 1920x1080 and at 1920x1080 with 125% zoom, plus a commands popover wider than its column (`audit.js`);
  - a hidden-tab canvas reported as tiny (a false alarm in the audit itself, fixed in the audit).
- **Screenshots found:**
  - the JUMP TO row wrapping and causing 23 px of page scroll;
  - list numbers clipped in the right panel;
  - a right panel taller than the window;
  - the Challenge seed controls wrapping onto a second header row;
  - colour reduction of the saved PNGs turning amber into red.

## MCP

- `tools/sim-mcp/server.js` (`ccfe953`): an MCP server over stdio with `list_levels`, `run_program` and `suggest_fix`, tested over stdin and stdout (`tests/mcp.test.js`).
- Earlier, registering it in the workspace `.kiro/settings/mcp.json` was blocked by a Kiro permission rule. The exact errors are in `docs/mcp-proof.md`, together with a direct stdio transcript.
- In run 3 the server's tools were available in the agent session, and all three were called through Kiro on 2026-11-25. The calls and raw outputs are in `docs/mcp-proof.md` under "Through Kiro".
- The Kiro docs agent (introspect) was used once, to check the MCP configuration format and reload behaviour.

## The IDE

- The whole build ran in Kiro IDE agent sessions: plans, code, tests, git commits and pushes, headless-Chrome checks (`scripts/cdp.js`, `e2e-levels.js`, `audit.js`), and a g++ compile check of the exported C++.
- The suite was 312 tests at the end of the main build (`47637fa`; an earlier version of these notes said 308, the count before the last task), 321 after overnight run 1 (`ab51f10`), 339 after run 2 (`c18c101`), 358 after run 3 (`c53d678`), 363 after the final polish (`c37c4f7`) 372 after the spec-audit tests (`ada0b21`) and 383 after the close-out run (`8600bdc`). These counts were rechecked by running each commit's suite in the final run. It took about 15 to 20 s before run 3 and about 45 s after.
- MCP registration: the user said they would register the server themselves. A `.kiro/settings/` folder appeared during run 2. The agent never read or changed it. The MCP calls in run 3 went through the tools Kiro offered to the agent.
- In run 3 a Kiro permission rule blocked `git push`, so the run-3 commits stayed local.
