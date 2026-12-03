# Kiro write-up (draft)

How Kiro was used to build Logo for Robots. Every statement links to a file or a commit in this repository. `[YOU: ...]` marks things only you can say.

## Kiro IDE vs Crew

- The whole app was built in Kiro IDE agent sessions: specs, code, tests, git commits, headless-browser checks and docs. The commit history runs from `143dab5` (specs, before any code) to the submission candidate tag.
- The agent worked from written task lists. It committed after each item only when the full suite passed, and logged what it could not do in reports: `.kiro/build-report.md`, `.kiro/overnight-report.md`, `.kiro/ux-report.md`.
- Kiro Crew: not used in this repository. I first built a smaller game in a separate repo using Kiro Crew's chat, scrapped it, and built this project in the IDE.

## Custom agents

Two read-only custom agents in `.kiro/agents/`. Both use `tools: ["read"]`, `includeMcpJson: false`, `includePowers: false`, and permission rules that deny `fs_write` and `shell`.

- **`ux-reviewer`** (`09da587`) reviews screenshots and on-screen text for clutter, contradictions and unclear wording.
  - It was run once at the end of the UX redesign, on `docs/screenshots/ux2/after/`.
  - It reported 15 findings, 1 of them High. The status line said OUT OF BATTERY while DIAGNOSIS named a stall as the root cause.
  - That one was fixed with a test (`4e13b5f`). The findings and the response to each are in `.kiro/ux-review.md`.
- **`spec-auditor`** (`ff2ed26`) compares `.kiro/specs/logo-robots/` with the code and tests.
  - It was run once as a sub-agent. Its report, with a check of every finding, is in `.kiro/spec-audit.md`.
  - It found requirements without tests (A1, A2), documentation drift (B2, B3, B5, B8, B9 and 15 design items), and one stale status line in `docs/mcp-proof.md`.
  - One finding was wrong (A3: a test it missed). None was a bug in the app.
  - Fixed: two new tests (`ada0b21`) and the documentation drift (`7ca3034`).

## Agent hooks

- `.kiro/hooks/run-tests-on-save.json` (`e6a4034`) runs tests when a `.js` file is saved. It ran the whole suite at first. When the suite reached about 45 s, it was changed to a fast subset (`04a6baf`): 19 files, now 282 of the 408 tests, about 2.6 s on AC power and about 6 s on battery. `tests/hooks.test.js` pins the list, and the README documents it. The full suite still runs before every commit.
- `.kiro/hooks/run-level-tests-on-save.json` (`6ea15b1`) runs the level and generator tests when `levels.js` or `gen.js` is saved.
- The IDE chat shows 'N hooks triggered' on agent edits; screenshots are in docs/screenshots/hooks/. The IDE chat shows "N hooks triggered" on agent edits; a screenshot is in docs/screenshots/hooks/.

## Spec-driven development

- `.kiro/specs/logo-robots/` (requirements, design, tasks) was written before any code (`143dab5`). Requirements use "When X, the system shall Y". The design holds the physics equations, constants, module interfaces and a tuning log.
- Every later feature went through the spec first: the Auto-Fix Coach (`be800e6`); power, bumper, chapters and Challenge Mode (`7519a60`); tasks 33 to 38 (`53f7136`); the UX redesign R15 with tasks 39 to 50 (`096c456`).
- The tuning log (design section 10) records every constant change with the old value, the new value and the reason.
- At the end, the spec auditor checked the specs against the code (see Custom agents), and the drift it found was fixed in the specs.

## Steering docs

- `.kiro/steering/product.md`, `tech.md` and `design.md` (`143dab5`), updated with later features (`7519a60`, `53f7136`, `e47db6b`, `db892fd`).
- They set concrete rules that the code and tests follow:
  - no build step and plain script tags, so the app works from `file://` and on GitHub Pages (`tests/paths.test.js`, `tests/smoke.test.js`);
  - no DOM access in logic files (`tests/nodom.test.js`);
  - a fixed 60 Hz deterministic simulation with a golden-run fixture that is never regenerated (`tests/compat.test.js`);
  - 7:1 text contrast;
  - the three-zone layout.
- The visual audit showed that the steering's own red failed its own 7:1 rule as text, so a text tint was added to the steering palette (`e47db6b`).
- `product.md` and `tech.md` now describe the browser storage (the last level, each level's program, passed levels) and keep "saving to files or a server" out of scope.

## MCP

- `tools/sim-mcp/server.js` (`ccfe953`) is the simulator as an MCP server over stdio, with `list_levels`, `run_program` and `suggest_fix`. It is tested over stdin and stdout (`tests/mcp.test.js`).
- `.kiro/settings/mcp.json` registers it with a relative path: `node tools/sim-mcp/server.js` (committed in `06ac184`).
- Registering it from the agent was first blocked by a Kiro permission rule. That is recorded in `docs/mcp-proof.md`.
- Later all three tools were called through Kiro (2026-11-25). The exact calls and raw outputs are in `docs/mcp-proof.md` under "Through Kiro".

## Property-based testing

- No library: a seeded mulberry32 generator in `tests/helpers.js`, with the seed printed on failure.
- Property tests:
  - parser: `tests/lang.property.test.js`, `a8b01ec`;
  - simulation: `tests/sim.property.test.js`, `b4d0a1b`;
  - coach: `tests/coach.property.test.js`, `3a3e0fc`;
  - generator over all 150 seeds: `tests/gen.property.test.js`, `c077734`;
  - power and bumper: `2171aec`;
  - export: `b2ba311`.
- Deliberately broken versions of the code were run to check that the properties can fail:
  - 4 changes to `sim.js` for task 9, 3 caught;
  - 3 changes to `coach.js` for task 16, all caught;
  - 4 changes to `sim.js` for task 22, all caught.
- Bugs found by tests (all during the main build, listed in `docs/kiro-writeup-notes.md`):
  - nested empty `repeat` loops could hang the simulation (`67aaf50`);
  - a slipping wheel could brake a robot driving forward (`dcce1fb`);
  - turns missed by up to 4 degrees (`dcce1fb`);
  - 7.05 printed as "7.0" (`f3702b7`).

## Kiro powers

- Not used. No powers were installed or loaded for this project, and both custom agents set `includePowers: false`.
