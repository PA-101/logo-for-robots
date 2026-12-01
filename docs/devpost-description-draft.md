# Devpost description (draft)

`[YOU: ...]` marks text only you can write. Everything else is taken from the repository and can be checked there.

## Problem

Beginners learn programming with a perfect turtle: `forward 50` moves exactly 50 steps. Real robots do not work like that. Motors lose torque as they speed up, a stalled motor draws its maximum current, batteries sag and run flat, wheels slip on smooth floors, and a robot cannot know how far away a wall is. Students who move from screen to robot are surprised when the same program misses the goal.

## Who it is for

Students learning robot programming who know little or nothing about motors, batteries or friction, and the teachers who introduce them to it. [YOU: anything about who you built it for, or who tried it.]

## What it does

- **Logo, revived:** a small Logo-style language (`forward`, `back`, `left`, `right`, `wait`, `repeat`, `power`, `until-bump`, `if wall-ahead`, `if bumped`) with friendly, line-numbered errors.
- **A robot that is not a turtle:** a deterministic 60 Hz simulation of a two-wheeled robot. Motor torque falls with speed, stall current is `Vt / R`, the battery sags under load and drains, wheels slip when they ask for more force than friction allows, and it has walls, a distance sensor and a front bumper.
- **Three chapters, 9 handpicked levels:**
  - Basics;
  - Grip and Power: at full power the wheels spin on ice, so you learn to lower `power`;
  - Bumpers: each level has 3 layouts with different lengths, so measured distances fail and `until-bump` works.
- **Challenge Mode:** 150 levels generated from a seed. The reference program comes from the same path, so every seed can be solved. The title and objective are counted from the map.
- **DIAGNOSIS:** after a failure, the cause with real numbers from the run ("The robot stalled against a wall for 3.5 s, drawing 0.72 A"). Click a cause to ring where it happened on the map. A slip shows the force the wheels asked for against the grip limit.
- **TELEMETRY:** a live graph of speed, motor current and battery level.
- **Auto-Fix Coach:** a deterministic search over small numeric edits (distances, turns, waits, power), each one simulated. It shows the smallest change that passes as a diff and as a dashed "suggested path" on the map, then APPLY FIX with UNDO. It is not AI.
- **Export:** the program as C++ or MicroPython for a real two-wheeled robot, with uncalibrated timing constants taken from the simulator and hardware notes on what to calibrate.
- **Watch demo:** a tour of the level you are on (about 20 to 40 s, any level or challenge seed): run, diagnose, fix, run again. Your own program comes back afterwards.
- **Next level and progress:** after a pass, a Next level button; passed levels and seeds get a "✓ passed" mark, kept in browser storage.

## How it was built

- Built in Kiro IDE with spec-driven development. Requirements, design and tasks in `.kiro/specs/logo-robots/` came before any code, and every later feature went through the spec first. Steering docs in `.kiro/steering/` set the platform rules: no build step and plain script tags, so it works from `file://` and on GitHub Pages; no DOM in logic files; a deterministic simulation.
- Plain HTML, CSS and JavaScript with no dependencies.
- 391 tests with Node's built-in runner, including property-based tests with a seeded generator.
- Headless-browser scripts check the real UI: a 55-check soak run, a visual audit of 112 states, and checks for the coach, the markers and the demo.
- Two Kiro hooks run tests when files are saved.
- Two read-only custom agents, a UX reviewer and a spec auditor, reviewed the result.
- The simulator is also an MCP server (`tools/sim-mcp/`), called through Kiro (`docs/mcp-proof.md`).
- [YOU: your own part: decisions you made, what you reviewed, what you changed by hand.]

## Challenges

- **Making the physics matter.** Ice first had no effect at all on one level. Level 6 was redesigned, and the battery and time limits were tuned by simulation so that full power fails and the taught fix passes (design tuning log, `acead14`, `0f22173`).
- **Bugs that tests caught:**
  - a slipping wheel could brake a robot driving forward;
  - turns missed by up to 4 degrees;
  - nested empty loops could hang;
  - 7.05 printed as "7.0".
- **Text that matches the data.** Generated titles miscounted icy patches on 61 of 150 seeds, and called winding paths "corridors". The text is now counted from the map, and a test checks all 150 seeds.
- **Fewer things on screen.** At 1366x768 the editor, RUN, arena, status line and current tab fit without scrolling. A visual audit at 7 window sizes and zoom levels finds 0 issues.
- [YOU: the challenges you found hardest.]

## Limitations

- The battery is scaled for a demo (a few coulombs), so a flat battery happens within seconds.
- The wheel inertia is about 20 times a real wheel's, for numerical stability at 60 Hz.
- The coach only changes numbers and inserts `power` or `wait`. It cannot add missing commands.
- The exported code is uncalibrated and has not been run on a real robot. The C++ samples compile with g++, and the MicroPython samples run under CPython with stand-in hardware modules.
- Some late ice seeds take over 2 minutes to watch even at 4x (the slowest reference runs 682 simulated seconds).
- Desktop only, 2D only, no sound.

## What is next

[YOU: your plans. Ideas the repository points to, only if you want them:
- run the exported code on a real robot and calibrate the constants;
- shorter routes or a faster speed for the longest ice seeds;
- more chapters.]
