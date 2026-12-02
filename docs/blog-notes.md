# Blog and social post notes

Factual material only, taken from the repository (commits, test runs, reports), for you to write your own blog and social posts. This is not a post. `[YOU: ...]` marks things only you know.

## Timeline (commit dates, local time)

- 2026-11-22 `b08ad93`: initial commit.
- 2026-11-23 `143dab5`: steering, specs and README, before any code.
- 2026-11-23: tasks 1 to 13. The parser, physics, levels, telemetry, explanations and UI, then the Auto-Fix Coach spec (`be800e6`) and code (`4cbc180` to `5e876b4`).
- 2026-11-24:
  - power, bumper, 9 levels in 3 chapters, and Challenge Mode, spec first (`7519a60`);
  - the C++ export (`b2ba311`) and the MCP server (`ccfe953`);
  - the end of the main build: `47637fa`, 312 tests.
- 2026-11-24, two unattended overnight runs:
  - polish: `ed9ca9a` to `ab51f10`, 321 tests;
  - UX and hardware: `8e565a3` to `c18c101`, 339 tests, with the MicroPython export added in `ddc4349`.
- 2026-11-25: the UX redesign (R15). Spec `096c456`, the first custom agent `09da587`, and the end of the run at `c53d678` with 358 tests. The MCP tools were called through Kiro that day.
- 2026-11-29: the final polish, 9 items, `7d0c971` to `c37c4f7`, 363 tests.
- 2026-11-29 to 30: the final run:
  - hygiene `06ac184`;
  - Watch demo `43d83b1`;
  - spec auditor `ff2ed26`, `ada0b21`, `7ca3034`;
  - soak test `d59d2db`;
  - then the submission docs.
- 2026-11-30: the close-out run: steering sync `79dd3f6`, machine-speed budgets `42fabb1`, Run instantly `8c60fa9`, UX process doc `8600bdc`; 383 tests.
- 2026-12-01: the final polish run: a defect hunt (D1 to D4, D8 and D9 fixed; D5 to D7 fixed with the enhancements), Watch demo on any level, Next level, progress marks, a coach progress bar with Cancel, visual polish with reduced motion; 391 tests.
- 2026-12-01: the final GUI run: the Watch demo report checked on levels 2 to 9 and seeds 42 and 150 (not reproduced; it matched the code deployed before `d4d0443`), chapter themes, "Levels passed N/9", component cards, margin patterns, robot glow, a pass burst, a fixture-sensitivity test and a six-image gallery; 408 tests.

## Numbers

- 9 handpicked levels in 3 chapters, plus 150 generated Challenge levels.
- 10 language commands.
- About 4,800 lines (4,823) in the 11 app files: ui.js 2004, coach.js 477, sim.js 450, export.js 324, style.css 388, and the rest. Counted with PowerShell `Measure-Object -Line`, which skips blank lines.
- Tests:
  - 38 test files and 408 tests (at the final submission tag), Node's built-in runner, no dependencies;
  - 4 property-test files;
  - 162 recorded runs and 20 coach results in the golden fixture, which is never regenerated.
- Browser checks:
  - a 55-check soak run of the real UI, about 11 minutes, no console errors;
  - a visual audit of 16 states in 7 window and zoom configurations (112 states checked);
  - 16 files in `scripts/` (headless-browser checks, the visual audit, export and level checks, the golden recorder, `verify-submission.js`).
- Coach: at most 3000 candidates per search. On level 1 it tried 28 changes and found the fix `forward 50 -> forward 100`.
- Slowest ice seeds: the references for seeds 144, 123, 142 and 135 run 682, 607, 579 and 513 simulated seconds.

## Bugs, and what found them

- **Found by tests** (all during the main build):
  - nested empty `repeat` could hang (`67aaf50`);
  - a slipping wheel braked a forward-driving robot (`dcce1fb`);
  - turns missed by up to 4 degrees (`dcce1fb`);
  - 7.05 printed as "7.0" (`f3702b7`).
- **Found by scripts and screenshots:**
  - level 6 ignored ice (`acead14`);
  - a second jump in level 4's charge use (`0f22173`);
  - 13 first-time UX findings (`8e565a3`, fixed in `e93671a`);
  - 61 of 150 generated titles with the wrong patch count;
  - page scroll and clipping at several window sizes;
  - colour reduction of the saved screenshots turning amber into red.
- **Found by the custom agents:**
  - `ux-reviewer`: 15 findings, 1 High, a status word that disagreed with DIAGNOSIS (`4e13b5f`);
  - `spec-auditor`: 2 requirements without tests, documentation drift, 1 finding that was wrong, no app bugs.

## Kiro features used (evidence)

- Specs: `.kiro/specs/logo-robots/`.
- Steering: `.kiro/steering/` (3 files).
- Hooks: `.kiro/hooks/` (2 hooks).
- Custom agents: `.kiro/agents/` (2, both read-only).
- MCP: `tools/sim-mcp/`, `.kiro/settings/mcp.json`, `docs/mcp-proof.md`.
- Powers: not used.

## Things only you can add

- [YOU: why you picked Logo, and the Resurrection category]
- [YOU: what surprised you about working spec-first with an agent]
- [YOU: what you reviewed or changed yourself]
- [YOU: your experience with Kiro Crew, if any]
- [YOU: the social post must start with #KiroweenHackathon26]
