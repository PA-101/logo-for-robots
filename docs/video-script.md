# Demo video script (target 2:45, limit 3:00)

Record at 1366x768 or 1920x1080, browser zoom 100%. Before recording:

- open https://pa-101.github.io/logo-for-robots/ in a fresh browser profile, or clear site data, so the starters show;
- set SPEED to 4x for every step after the demo.

Run times below are measured from the simulator at 4x: the level 4 full-power run takes about 8 s, the fixed run about 7 s, and level 7 about 2 s.

| Time | On screen (exact actions) | Voice-over (suggested; [YOU: rewrite in your own words]) |
|---|---|---|
| 0:00 to 0:08 | The page loads and the boot title types "LOGO FOR ROBOTS". | "This is Logo, the 1960s turtle language, brought back to teach how real robots behave." |
| 0:08 to 0:36 | Click **Watch demo** under the editor and let it play to the end (about 19 s). It runs the level 1 starter (caption "Starter with a small bug. Goal: ..."), RUN, the failure in DIAGNOSIS, the ring on the map, SUGGEST A FIX with the dashed path, APPLY FIX, RUN, the pass, "Fixed. Try the next level." | "Every level starts with a program that has a small bug. It fails, DIAGNOSIS says why with real numbers, and the Auto-Fix Coach searches for the smallest change that works, drawn as a dashed path." |
| 0:36 to 0:40 | The demo ends and the user's program and level are back. Click **Run instantly** once: the level 1 starter fails at once, with the same DIAGNOSIS. Click **4x**. | "Run instantly skips the animation. Now the physics." |
| 0:40 to 1:12 | Click JUMP TO **Grip and Power 4-6**. Click **RUN** (about 8 s). The wheels slip on the ice and the battery runs flat. DIAGNOSIS opens. Click the slip cause: a ring on the map, and the ASKED and GRIP bars. | "At full power the wheels ask the ice for more force than it can give. They spin, the robot slides, and the battery runs flat." |
| 1:12 to 1:30 | Click **SUGGEST A FIX**, wait for SUGGESTED FIX, point at the diff (`power 80`) and the dashed path. Click **APPLY FIX**, then **RUN** (about 7 s). PASS, and the TELEMETRY tab shows the speed, current and battery curves. | "The coach tries small edits and simulates each one. Lower power keeps grip, and now it passes." |
| 1:30 to 1:55 | Click JUMP TO **Bumpers 7-9**. **RUN**. The chips read `A PASS  B FAIL  C FAIL`. Click the **B FAIL** chip to replay layout B. In the editor, replace line `forward 150` with `until-bump` and a new line `back 15`. **RUN**: "PASS on all 3 layouts". | "A real robot does not know how far a wall is. Measured distances fit one layout. Feeling for the wall with the bumper fits all three." |
| 1:55 to 2:08 | Click JUMP TO **Challenge 150**. Show the title "10 turns, 2 icy patches" and the winding path of 1400 cm, then click **NEXT** once. | "150 more levels come from a seed. Each one can be solved, and its description is counted from the map." |
| 2:08 to 2:20 | Click **Export code**, switch LANGUAGE from C++ to MicroPython, and open HARDWARE NOTES. Press Esc. | "When you are ready for hardware, the program exports to C++ or MicroPython with uncalibrated constants and notes on what to calibrate." |
| 2:20 to 2:45 | Switch to Kiro IDE and show, in order: `.kiro/specs/logo-robots/requirements.md`, `.kiro/steering/`, `.kiro/hooks/`, `.kiro/agents/` (ux-reviewer and spec-auditor), `docs/mcp-proof.md` ("Through Kiro"). Run `npm test` in the terminal and show the final count. | "It was built spec-first in Kiro, with steering rules, test hooks, two read-only review agents, the simulator as an MCP server, and 391 tests." [YOU: check the count shown by npm test] [YOU: add your own sentence about using Kiro] |
| 2:45 to 2:50 | The live URL on screen. | "Try it at pa-101.github.io/logo-for-robots." |

Notes:
- The full suite takes about 25 to 45 s. If that is too long for the video, cut the wait or show a recording of it finishing.
- Upload to YouTube as Public (not Unlisted, unless the rules allow it), and check that the length is under 3:00. [YOU: confirm the visibility the rules require]
