# Demo video script (target 2:46, limit 2:50)

Record at 1920x1080 (or 1366x768), browser zoom 100%, on AC power. Before recording:

- open https://pa-101.github.io/logo-for-robots/ in a fresh browser profile, or clear site data, so the starters, the "New: ..." banners and "Levels passed 0/9" show;
- the page opens on level 1.

Times below were measured from the current code: the level 1 Watch demo takes about 19 s (`scripts/e2e-demo-levels.js` and `scripts/e2e-demo.js`). At 4x, the level 4 full-power run takes about 8 s and the fixed run about 7 s.

| Time | On screen (exact actions) | Voice-over (suggested; [YOU: rewrite in your own words]) |
|---|---|---|
| 0:00 to 0:06 | The page loads and the boot title types "LOGO FOR ROBOTS". | "This is Logo, the 1960s turtle language, brought back to teach how real robots behave." |
| 0:06 to 0:28 | On level 1, click **Watch demo** under the editor and let it play (about 19 s). It runs the level 1 starter (caption "Starter with a small bug. Goal: ..."), the failure in DIAGNOSIS, the ring on the map, SUGGEST A FIX with the dashed path, APPLY FIX, RUN, the pass, and "Fixed. Try the next level." The level never changes. | "Every level starts with a program that has a small bug. It fails, DIAGNOSIS says why with real numbers, and the coach searches for the smallest change that works." |
| 0:28 to 0:40 | The demo ends and your program is back. Under the objective, the banner reads "New: Motors and battery - learn more". Click **learn more**: the card with one sentence and a diagram. Click **CLOSE**. Click **4x**. | "The first time a level uses something new, a card explains it." |
| 0:40 to 1:08 | Click JUMP TO **Grip and Power 4-6**: the colours turn ice cyan and the badge says GRIP AND POWER. Click **RUN** (about 8 s). The wheels glow amber as they slip, and the battery runs flat. DIAGNOSIS opens. Click the slip cause: a ring on the map, and the ASKED and GRIP bars. | "At full power the wheels ask the ice for more force than it can give. They spin, the robot slides, and the battery runs flat." |
| 1:08 to 1:28 | Click **SUGGEST A FIX**, wait for SUGGESTED FIX, and point at the diff (`power 80`) and the dashed path. Click **APPLY FIX**, then **RUN** (about 7 s). PASS: a short burst in the goal, the RESULT panel with **Next level**, and "Levels passed 1/9" in the header. A pass opens DIAGNOSIS, so click the **TELEMETRY** tab on camera to show the speed, current and battery curves. | "The coach tries small edits and simulates each one. Lower power keeps grip, and now it passes." |
| 1:28 to 1:50 | Click JUMP TO **Bumpers 7-9** (amber theme). **RUN**. The chips read `A PASS  B FAIL  C FAIL`. In the editor, replace the line `forward 150` with `until-bump` and a new line `back 15`. **RUN**: "PASS on all 3 layouts". | "A real robot does not know how far a wall is. A measured distance fits one layout. Feeling for the wall with the bumper fits all three." |
| 1:50 to 2:02 | Click JUMP TO **Challenge 150** (violet theme). Show the title "10 turns, 2 icy patches" and the winding path of 1400 cm, then click **NEXT** once. | "150 more levels come from a seed. Each one can be solved, and its description is counted from the map." |
| 2:02 to 2:12 | Click **Export code**, switch LANGUAGE from C++ to MicroPython, and open HARDWARE NOTES. Press Esc. | "For hardware, the program exports to C++ or MicroPython, with uncalibrated constants and notes on what to calibrate." |
| 2:12 to 2:40 | Switch to Kiro IDE and show, in order: `.kiro/specs/logo-robots/requirements.md` (scroll to R17), `.kiro/steering/`, `.kiro/hooks/`, `.kiro/agents/` (ux-reviewer and spec-auditor), `docs/mcp-proof.md` ("Through Kiro"). Show the end of an `npm test` run you recorded earlier, with its final count. | "It was built spec-first in Kiro, with steering rules, test hooks, two read-only review agents, the simulator as an MCP server, and 408 tests." [YOU: check the count shown by npm test] [YOU: add your own sentence about using Kiro] |
| 2:40 to 2:46 | The live URL on screen. | "Try it at pa-101.github.io/logo-for-robots." |

Notes:
- The full suite takes about 30 to 35 s on AC power and about 80 s on battery, so record it beforehand and show only the end.
- Upload to YouTube as Public (not Unlisted, unless the rules allow it), and check that the length is under 3:00. [YOU: confirm the visibility the rules require]
