# Design: Logo for Robots

Constants below are the values after tuning in task 8. See section 10 for every change from the original starting values.

## 1. File layout

```
index.html      page structure, loads scripts in the order below
style.css       phosphor-green terminal theme (see steering/design.md)
lang.js         tokenizer + parser          (no DOM)
levels.js       level definitions + builder (no DOM)
sim.js          physics + interpreter       (no DOM)
telemetry.js    sample recorder + graph scaling (no DOM)
explain.js      failure explanation         (no DOM)
coach.js        Auto-Fix Coach search       (no DOM)
gen.js          Challenge Mode level generator (no DOM)
export.js       program to microcontroller C++ (no DOM, task 34)
ui.js           editor, controls, canvas drawing, main loop (only DOM user)
tests/          helpers.js, *.test.js (node --test tests/)
tests/fixtures/ golden-runs.json (recorded before the power/bumper change, see section 12)
tools/sim-mcp/  developer MCP server, not shipped (task 37)
```

Script order in `index.html`: `lang.js`, `levels.js`, `sim.js`, `telemetry.js`, `explain.js`, `coach.js`, `gen.js`, `export.js`, `ui.js`. Each logic file ends with `if (typeof module !== 'undefined') module.exports = {...}` and otherwise attaches to `window.LFR.<name>` (see steering/tech.md). Under Node, files load each other with `require`.

## 2. Units and coordinates
- SI units in the simulation: meters, seconds, kilograms, newtons, amperes, volts, coulombs, radians.
- The language uses centimeters and degrees. Conversion happens once, in `sim.js`.
- World is y-up. Heading `theta` is 0 along +x, positive counter-clockwise. `left` is positive, `right` negative.
- The UI flips y when drawing.
- `DT = 1/60` s.

## 3. Constants (`sim.js` exports them as `C`)

| Name | Symbol | Value | Meaning |
|---|---|---|---|
| `MASS` | m | 2.0 kg | robot mass |
| `BODY_R` | r_b | 0.10 m | body radius (collision circle) |
| `TRACK` | b | 0.16 m | distance between wheels |
| `WHEEL_R` | r | 0.03 m | wheel radius |
| `I_YAW` | I | 0.01 kg m^2 | yaw inertia (0.5 m r_b^2) |
| `J_WHEEL` | Jw | 0.0005 kg m^2 | wheel inertia (used while slipping) |
| `MOTOR_R` | R | 12 ohm | winding resistance |
| `KE` | ke | 0.277 V s/rad | back-EMF constant |
| `KT` | kt | 0.277 N m/A | torque constant (equal to ke in SI) |
| `DRAG_V` | c_v | 0.5 N s/m | linear drag |
| `DRAG_W` | c_w | 0.002 N m s/rad | yaw drag |
| `G` | g | 9.81 m/s^2 | gravity |
| `MU` | mu | 0.6 | default friction coefficient |
| `V_FULL` | | 7.4 V | open-circuit voltage at full charge |
| `V_EMPTY` | | 6.0 V | open-circuit voltage at zero charge |
| `R_INT` | Rint | 0.8 ohm | battery internal resistance |
| `SENSOR_RANGE` | | 1.0 m | distance sensor range |
| `WALL_AHEAD_DIST` | | 0.35 m | `wall-ahead` is true when sensor distance is below this |
| `CRUISE_DUTY` | | 0.8 | duty for forward/back |
| `TURN_DUTY` | | 0.6 | duty per wheel for left/right |
| `BRAKE_TAU` | | 0.13 s | linear braking time constant (used to start braking early) |
| `TURN_BRAKE_TAU` | | 0.10 s | yaw braking time constant |
| `TURN_SLOW_ZONE` | | 0.8 rad | turns drop to `TURN_SLOW_DUTY` when this close to the target |
| `TURN_SLOW_DUTY` | | 0.3 | duty per wheel in the slow zone |
| `SLIP_REGRIP_SPEED` | | 0.02 m/s | a slipping wheel grips again below this spin speed |
| `SLIP_MERGE_TIME` | | 0.25 s | slip bursts closer than this are one event |
| `STALL_SPEED` | | 0.02 m/s | below this, a pushing robot counts as stalled |
| `STALL_TIME` | | 0.5 s | time below `STALL_SPEED` before a `stall` event |
| `SAMPLE_EVERY` | | 6 steps | telemetry rate (10 Hz) |
| `STALL_DUTY` | | 0.2 | a wheel counts as "commanded" above `STALL_DUTY * power` |
| `BUMPER_COS` | | 0.5 | bumper pressed when a contact normal `n` has `n . heading < -BUMPER_COS` (within 60 degrees of straight ahead) |
| `UNTIL_BUMP_TIMEOUT` | | 15 s | longest `until-bump` drive before `bump_timeout` |
| `UNTIL_BUMP_SETTLE_MAX` | | 2 s | longest braking phase of `until-bump`; with the drive timeout this is a hard 17 s limit per command |

Derived (documented for tests): no-load speed `V_NL = WHEEL_R * V_FULL / KE = 0.80 m/s`. Normal force per wheel `N = MASS * G / 2 = 9.81 N`. Friction limit per wheel `F_max = mu * N` (5.89 N on normal floor).

## 4. Physics equations (one step, in this order)

State: `x, y, theta, v` (forward speed), `w` (yaw rate), `wL, wR` (wheel angular speed), `slipL, slipR` (booleans), `charge` (C), `t`.

1. **Controller** sets duties `uL, uR` in [-1, 1] (section 5).
2. **Battery voltage**: `soc = charge / capacity`; `Voc = V_EMPTY + (V_FULL - V_EMPTY) * soc`; `Vt = max(0, Voc - R_INT * I_draw_prev)`, where `I_draw_prev` is the battery draw from the previous step (0 on the first step).
3. **Motor** per wheel `i`: 
   - `V_i = u_i * Vt`
   - `I_i = (V_i - KE * w_i) / MOTOR_R` (signed winding current)
   - `tau_i = KT * I_i`
   - `F_i = tau_i / WHEEL_R` (force the motor asks of the ground)
   
   Torque falls linearly with wheel speed and is zero at `w_i = V_i / KE` (no-load). At `w_i = 0` the current is `V_i / MOTOR_R`, the stall current.
   - Motor current shown on the graph: `I_motor = |I_L| + |I_R|`.
   - Battery draw counts only motoring current: `draw_i = max(0, I_i * sign(V_i))`, with `draw_i = 0` when `u_i = 0`. Braking current is dissipated and never charges the battery. `I_draw = draw_L + draw_R`.
4. **Ground contact and slip** per wheel, with ground speeds `vL = v - w*TRACK/2`, `vR = v + w*TRACK/2`, and `F_lim = mu_cell * N` where `mu_cell` is the friction of the floor cell under the robot center (`MU`, or the level's slick value):
   - If wheel is not slipping and `|F_i| <= F_lim`: it grips. `F_ground_i = F_i` and `w_i = v_i / WHEEL_R`.
   - If `|F_i| > F_lim`: it starts slipping. Set `slip_i = true`, and record a `slip` event with `required = |F_i|`, `limit = F_lim`. Slip bursts of one wheel that start less than 0.25 s after the previous one ended are merged into the same event (its `peak` rises).
   - While slipping: `s = sign(F_i)`; `F_ground_i = F_lim * s`; `w_i_new = w_i + DT * (tau_i - WHEEL_R * F_ground_i) / J_WHEEL`. The wheel may spin ahead of the ground but not fall behind it in the drive direction: if `s * (w_i_new * WHEEL_R - v_i) < 0` then `w_i_new = v_i / WHEEL_R`.
   - Slipping ends (wheel grips again) when `|F_i| <= F_lim` and `s * (w_i_new * WHEEL_R - v_i) < 0.02`. Then `w_i = v_i / WHEEL_R` and `F_ground_i = F_i`.
   - Wheel inertia is ignored while gripping and used only while slipping.
5. **Body** (semi-implicit Euler):
   - `v += DT * (F_ground_L + F_ground_R - DRAG_V * v) / MASS`
   - `w += DT * ((F_ground_R - F_ground_L) * TRACK / 2 - DRAG_W * w) / I_YAW`
   - `theta += DT * w`
   - `x += DT * v * cos(theta)`, `y += DT * v * sin(theta)`
6. **Walls**: for each wall rectangle, find the closest point `p` to the center. If `|center - p| < BODY_R`, move the center out along the normal `n` so the distance equals `BODY_R`. Remove the part of the world velocity pointing into the wall (`vn = vel . n`, if `vn < 0`, `vel -= vn * n`), then `v = vel . heading`. Record a `collision` event when contact begins with impact speed above 0.05 m/s. `contact = true` while touching.
6b. **Bumper and bumped flag** (new, after the wall loop): `bumper = true` if any wall contact this step has `n . (cos theta, sin theta) < -BUMPER_COS`. If contact begins this step (`touching && !wasContact`, any speed), set `bumpedFlag = true`. Neither changes motion; `collision` events keep their 0.05 m/s threshold.
7. **Stall timer**: if `contact` and `max(|uL|, |uR|) > STALL_DUTY * power` and `|v| < STALL_SPEED`, add `DT` to `stallTime`; otherwise reset it to 0. When `stallTime` first reaches `STALL_TIME`, record a `stall` event; the event's `duration` and `current` (latest `I_motor`) update while the stall continues.
8. **Battery**: `charge = max(0, charge - I_draw * DT)`. If `charge == 0`, set `uL = uR = 0`, record `battery_flat` once, end the run.
9. **Goal and time**: if the center is inside the goal rectangle, record `goal` and end with PASS. If `t >= timeLimit`, record `timeout` and end with FAIL. `t += DT`.

Invariants (used as property tests): `charge` never increases; `0 <= charge <= capacity`; `|v| <= V_NL`; wheel speeds `|w_i| * WHEEL_R <= V_NL`; the robot center is never inside a wall; no NaN or Infinity in the state.

## 5. Program execution (in `sim.js`)

The interpreter holds a stack of frames `{nodes, index, remaining}` and one active command. When there is no active command, it takes the next node:
- `repeat`: push a frame for the body with `remaining = n`.
- `if wall-ahead`: read the sensor now; push the body if `distance < WALL_AHEAD_DIST`.
- `forward/back N`: start a move with `target = N / 100` m, direction `d = +1 / -1`, and `travelled = 0`.
- `left/right N`: start a turn with `target = N * pi / 180`, direction `d = +1 / -1`, and `turned = 0`.
- `wait N`: start a wait of `N` seconds.
- `power N` (new): set `power = N / 100` at once and take the next node in the same step (no time passes). `power` starts at 1.
- `if bumped` (new): read `bumpedFlag`, clear it, push the body if it was set.
- `until-bump` (new): start a bump drive with `elapsed = 0`.

Every drive duty below is multiplied by `power` (`CRUISE_DUTY * power`, `TURN_DUTY * power`, `TURN_SLOW_DUTY * power`). With `power = 1` the numbers are exactly the original ones, so programs without `power` run bit-for-bit as before.

Active command behavior (each step):
- **Move**: `travelled += d * v * DT`, `rem = target - travelled`. While `rem > BRAKE_TAU * |v| + 0.005`: `uL = uR = d * CRUISE_DUTY * power`. Otherwise `uL = uR = 0` (brake). The move ends when `rem <= BRAKE_TAU * |v| + 0.005`, `|v| < 0.02` and `|w| < 0.05`. If the robot is blocked and stalled, it keeps pushing until the timeout or battery ends the run.
- **Turn**: `turned += d * w * DT`, `rem = target - turned`. While `rem > TURN_BRAKE_TAU * |w| + 0.01`: `uL = -d * td`, `uR = d * td`, where `td = TURN_SLOW_DUTY * power` if `rem < TURN_SLOW_ZONE` and `TURN_DUTY * power` otherwise. Otherwise brake (`u = 0`). Moves and turns latch into braking: once braking starts it continues until the command ends. Ends when braking and `|w| < 0.05` and `|v| < 0.02`.
- **Wait**: `u = 0` until `N` seconds pass.
- **Bump drive** (new): `elapsed += DT`. While not braking: if `bumper` (from the previous step's contact) then start braking; else if `elapsed >= UNTIL_BUMP_TIMEOUT` record `bump_timeout {t, line}` and start braking; else `uL = uR = CRUISE_DUTY * power`. Braking: `u = 0` until `|v| < 0.02` and `|w| < 0.05`, or until `UNTIL_BUMP_SETTLE_MAX` (2 s) of braking has passed, then the command ends. So every `until-bump` ends within `UNTIL_BUMP_TIMEOUT + UNTIL_BUMP_SETTLE_MAX` = 17 s (R10.3a), whatever the floor or walls do. Cutting the motors on contact means `until-bump` never produces a `stall`.

Spec-time measurement with emulated power (duties scaled by hand in a throwaway script): move error stays within 1.5 cm and turn error within 1.5 degrees at every power from 10 to 100; time grows roughly as 1 / power (`forward 300`: 5.3 s at 100, 48.5 s at 10). With the old fixed 0.2 stall threshold no stall was detected at power 20 or below, which is why the threshold scales with power.

When the stack empties, `programDone = true`. The run ends as FAIL (`program_ended`) once `programDone` and `|v| < 0.02` and no goal was reached. `forward 0` and `wait 0` end in one step.

## 6. Language (`lang.js`)

Grammar (case-insensitive, whitespace and newlines are separators, `;` starts a comment to end of line):

```
program  := { command }
command  := ("forward"|"back"|"left"|"right"|"wait"|"power") NUMBER
          | "until-bump"
          | "repeat" NUMBER block
          | "if" ("wall-ahead" | "bumped") block
block    := "[" { command } "]"
NUMBER   := digits [ "." digits ]
```

Limits (`LIMITS`): move distance 0 to 1000 cm; turn 0 to 3600 degrees; repeat count 1 to 100; wait 0 to 60 s; power 10 to 100 (`MIN_POWER`, `MAX_POWER`; decimals allowed); `power` and `until-bump` each count as 1 command; nesting depth at most 8; program text at most 5000 characters; at most 2000 commands after expanding all repeats (counted with saturation, so the check itself cannot overflow or hang).

The tokenizer records the line of each token. The parser is a hand-written recursive descent with an explicit depth counter. It runs inside a `try/catch` as a last resort that returns an internal-error result, but it is written so the catch should never trigger.

Error messages (plain language, with the line number): 
- `Line 3: I don't know the word "fowrard". Did you mean "forward"?` (suggest when edit distance is 2 or less)
- `Line 2: "forward" needs a number, like forward 50.`
- `Line 4: This "[" is never closed. Add a "]".`
- `Line 6: Found a "]" with no matching "[".`
- `Line 5: "repeat" needs a "[" after the number.`
- `Line 1: 5000 is too big for "forward". The most is 1000.`
- `Line 7: Blocks are nested too deeply (limit 8).`
- `Nothing to run. Type a command like forward 50.` (reported with `line: 0`)
- New: `Line 2: "power" needs a number from 10 to 100, like power 50.` (missing number), `Line 2: 150 is too big for "power". The most is 100.`, `Line 2: "power" must be at least 10, but I found 5.`
- New: `Line 4: "until-bump" does not take a number. It drives until the bumper touches a wall.` (when a number follows it)
- Changed wording for `if` without a condition: `"if" needs a condition: wall-ahead or bumped, like: if wall-ahead [ left 90 ]`. It still contains "wall-ahead", which the existing test checks.
- `power` and `until-bump` join the "did you mean" keyword list. Existing suggestions are unchanged (checked: `lft`, `fowrard`, `repeet` keep their suggestions; `banana` still gets none).
- With `{ positions: true }`, `power` nodes get `start`, `numStart`, `numEnd`, and `until-bump` / `if bumped` nodes get `start`.

## 7. Levels (`levels.js`)

A level is defined by an ASCII map. Cell size is 0.5 m. Characters: `#` wall, `.` floor, `S` start (heading 0 unless `startHeading` is set), `G` goal cell, `o` slick floor.

| id | Name | Map (rows top to bottom) | Battery | Time limit | Slick mu | Reference program |
|---|---|---|---|---|---|---|
| 1 | First Steps | `#######` / `#S....#` / `#####.#` / `#####G#` / `#######` | 3 C | 12 s | | `forward 200` `right 90` `forward 100` |
| 2 | Staircase | `#########` / `#S..#####` / `###.#####` / `###...###` / `#####.###` / `#####..G#` / `#########` | 2.5 C | 25 s | | `repeat 2 [ forward 100 right 90 forward 100 left 90 ]` `forward 100` |
| 3 | Slippery Corner | `###########` / `#S....#####` / `#####o#####` / `#####o...G#` / `###########` | 1.5 C | 22 s | 0.25 | `forward 200` `right 90` `forward 100` `left 90` `forward 200` |

Level 3 turns on slick floor, so required wheel force exceeds the friction limit (5.89 N normal, 2.45 N slick) and the wheels slip. Battery and time limits were tuned in task 8 (section 10). Each reference program passes using at most 75 percent of the time and battery, and a program that drives into a wall fails with `collision`, `stall` and `battery_flat` events.

`buildLevel(def)` returns:
```
{ id, name, cell, width, height,            // meters
  walls: [{x, y, w, h}],                     // one rectangle per '#' cell (y-up)
  slick: [{x, y, w, h}],                     // 'o' cells
  goal:  {x, y, w, h},
  start: {x, y, theta},                      // cell center
  capacity, timeLimit, mu, slickMu, reference }
```
`levels.js` exports `LEVELS` (array of 3 definitions), `getLevel(id)` (returns the built level, or level 1 for an unknown id), and `buildLevel`.

### 7b. Chapters, layouts and new levels (R11)

Compatibility: `LEVELS` stays exactly the 3 chapter 1 definitions, because existing tests check `LEVELS` has ids 1, 2, 3. New exports:
- `ALL_LEVELS`: the 9 definitions, ids 1 to 9.
- `CHAPTERS`: `[{ id: 1, name: 'Basics', levels: [1, 2, 3] }, { id: 2, name: 'Grip and Power', levels: [4, 5, 6] }, { id: 3, name: 'Bumpers', levels: [7, 8, 9] }]`.
- `getLevel(id, layout)`: looks up `ALL_LEVELS` (unknown ids still give level 1); `layout` is 0, 1 or 2 and defaults to 0.
- `buildLevel(def, layout)`: uses `def.layouts[layout].map` when `def.layouts` exists, otherwise `def.map`. The built level gains `chapter`, `layout` (`'A'`, `'B'`, `'C'` or `null`), `layoutCount` and `powerMatters`. A level with no `layouts` builds exactly as before.
- Goal: the goal rectangle is the bounding box of all `G` cells. A test checks every cell in that box is `G`. Levels with one `G` cell get the same rectangle as before.
- `powerMatters: true` (chapter 2 and icy challenge levels) turns on the coach's power-insert edits and adds the hint "Lower power asks the floor for less force." to the slip explanation. Other levels are untouched.

Starting values below are not tuned yet. Task 26 tunes them like task 8 and records final values and changes in section 10.

**Chapter 2: Grip and Power.** `o` cells here are ice (`slickMu` around 0.08). Spec-time experiment (duties scaled by hand, capacity 50 C so only the physics shows): on a long icy hairpin with friction 0.08, power 100 hit a wall and needed 85.8 s and 13.2 C; power 80 took 27.4 s and 2.44 C; power 70 took 26.4 s and 1.13 C; power 60 took 29.8 s and 0.96 C; power 50 took 35.0 s. Short icy maps (one or two corners) passed at every power, so all three levels use long ice legs after a turn, where full power slides into the walls. The time limit also punishes very low power, so each level has a power window.

| id | Name | Map (rows top to bottom) | Ice mu | Battery | Time | Reference |
|---|---|---|---|---|---|---|
| 4 | Ice Hairpin | `############` / `#Sooooooooo#` / `##########o#` / `#Gooooooooo#` / `############` | 0.08 | 4.0 C | 44 s | `power 70` `forward 450` `right 90` `forward 100` `right 90` `forward 450` |
| 5 | Frozen Switchback | `#############` / `#Soooooooooo#` / `###########o#` / `#ooooooooooo#` / `#o###########` / `#ooooooooooG#` / `#############` | 0.08 | 4 C | 75 s | `power 70` `forward 500` `right 90` `forward 100` `right 90` `forward 500` `left 90` `forward 100` `left 90` `forward 500` |
| 6 | Black Ice | `##################` / `#S..o#############` / then 6 rows of `####o#############` / `####ooooooooo...G#` / `##################` | 0.08 | 1.8 C | 46 s | `forward 150` `power 60` `right 90` `forward 350` `left 90` `forward 400` `power 100` `forward 200` |

Level 6 mixes normal floor and ice: a short dry start, an icy corner, two long ice legs (7 and 8 cells) and a dry finish. Full power everywhere runs the battery flat on the ice; the reference lowers power for the ice and raises it for the dry finish, which beats power 60 everywhere by about 10 percent in time. (Redesigned in task 26; see section 10.)

**Chapter 3: Bumpers.** Each level has layouts A, B and C with the same size, start and heading (east). A run passes only if all three pass.

| id | Name | Layout differences | Battery | Time | Reference |
|---|---|---|---|---|---|
| 7 | Dark Corridor | corridor of 3, 5 or 7 cells, goal in the cell below its end | 3 C | 20 s | `until-bump` `back 15` `right 90` `forward 50` |
| 8 | Long Hall | east leg 4, 6 or 3 cells, then south leg 2, 3 or 4 cells, goal east of the bottom | 3 C | 35 s | `until-bump` `back 15` `right 90` `until-bump` `back 15` `left 90` `forward 50` |
| 9 | Find the Door | corridor of 8 cells; the door in its south wall is at column 3, 5 or 8; a room below with a goal row along its floor | 3.5 C | 45 s | `right 90` `repeat 8 [ if wall-ahead [ left 90 forward 50 right 90 ] ]` `until-bump` |

`back 15` works because the bumper stops the robot with its centre `BODY_R` (0.10 m) from the wall, and the last cell's centre is 0.25 m from the wall.

Level 7 maps (width 10, height 4; rows 0 and 3 are all `#`):
- A: `#S...#####` / `####G#####`
- B: `#S.....###` / `######G###`
- C: `#S.......#` / `########G#`

Level 8 maps (width 10, height 7; unlisted rows are all `#`):
- A: row 1 `#S....####`, row 2 `#####.####`, row 3 `#####.G###`
- B: row 1 `#S......##`, rows 2 and 3 `#######.##`, row 4 `#######.G#`
- C: row 1 `#S...#####`, rows 2 to 4 `####.#####`, row 5 `####.G####`

Level 9 maps (width 10, height 6): row 0 `##########`, row 1 `#S.......#`, row 2 the door row (A `###.######`, B `#####.####`, C `########.#`), row 3 `#........#`, row 4 `#GGGGGGGG#`, row 5 `##########`.

Why a fixed program fails: the layout A program `forward 150` `right 90` `forward 50` (level 7) turns 2 cells too early on layout B and drives into the wall below the corridor. Task 26 adds that as a test for each chapter 3 level.

## 8. Module interfaces

### lang.js
- `parse(text, options) -> { ok, program, errors }`. With `options.positions === true`, every command node also gets `start` (character offset of its keyword) and, for nodes with a number, `numStart` and `numEnd` (offsets of the number token, end exclusive). Without the option the node shape is unchanged. The coach uses these offsets to edit the source text in place. `program` is an array of nodes: `{type:'forward'|'back'|'left'|'right'|'wait', n, line}`, `{type:'repeat', n, body, line}`, `{type:'if', cond:'wall-ahead'|'bumped', body, line}`, and new `{type:'power', n, line}` and `{type:'until-bump', line}`. `errors` is an array of `{line, message}`. Parsing stops at the first error, so today it holds one (R1.10 asks for an error with its line; the property test allows at most 5). Never throws.
- `LIMITS`, `countCommands(program)`.

### sim.js
- `createSim(level, program) -> sim`.
- `sim.step()` advances one step of `DT`. Does nothing after the run ends.
- `sim.state`: `{t, x, y, theta, v, w, wL, wR, uL, uR, charge, soc, Vt, Voc, current, draw, slipL, slipR, contact, sensor, programDone}`, plus new `power` (0.1 to 1), `bumper` (boolean) and `bumped` (the latched flag). The golden-run comparison (section 12) ignores these three new keys and compares every original key exactly.
- `sim.events`: array of `{type, t, ...}`:
  - `collision {speed}`
  - `stall {duration, current, duty}` (created when the stall reaches 0.5 s; `duration` and `current` keep updating while it lasts, so the current falls as the battery sags)
  - `slip {wheel:'L'|'R', required, limit, mu, peak}`
  - `battery_flat {charge_used}`
  - `timeout {limit, distance_to_goal}` (`distance_to_goal` is the straight-line distance in meters from the robot center to the goal-zone center; the same for `program_ended`)
  - `goal {}`
  - `program_ended {distance_to_goal}`
  - new: `bump_timeout {line, elapsed}` (an `until-bump` drove `UNTIL_BUMP_TIMEOUT` without the bumper being pressed; the program continues)
- `sim.result`: `{status:'running'|'pass'|'fail', reason:null|'goal'|'timeout'|'battery_flat'|'program_ended'}`.
- `sim.sensorDistance()`, `sim.wallAhead()`.
- `runToEnd(level, program, maxSteps) -> sim` for tests and the reference-solution check.
- `C` (constants), `noLoadSpeed()`.

### levels.js
`LEVELS`, `buildLevel`, `getLevel` as in section 7, plus `ALL_LEVELS`, `CHAPTERS` and the `layout` argument from section 7b.

### gen.js
See section 13. Exports `generate(seed)`, `SEED_MIN` (1), `SEED_MAX` (150), `difficulty(seed)`, `makeRng(seed)`.

### telemetry.js
- `createTelemetry(max = 1200) -> tel`.
- `tel.record(state, stepIndex)` appends a sample every `SAMPLE_EVERY` steps (step 0 included): `{t, speed: |v|, current: I_motor, charge: soc}`.
- `tel.samples` (array, oldest first), `tel.clear()`.
- `plotBounds(samples) -> {tMin, tMax, speedMax, currentMax}` rounds ranges up to a readable step so axes stay stable. Samples also carry `slip` and `stall` flags for the graph markers.

### explain.js
- `explain(snapshot) -> { verdict:'PASS'|'FAIL', title, causes:[{type, t, text, root}], summary }`, where `snapshot = {result, events, state, level}`. Text is built from event fields only. Rule order: earliest event first; the earliest cause is marked `root: true`. Example text: `The robot stalled against a wall for 1.2 s, drawing 0.74 A. A stalled motor draws its maximum current and wastes battery.`
- If there are no cause events and the result is fail: `The program finished 62 cm short of the goal.` User-facing distances are whole centimetres (`cm()`: metres x 100, rounded) and battery figures are percentages; events keep metres and coulombs. Battery flat: `The battery ran flat at 7.1 s after using 100% of its charge. With no power the motors stop.`
- New cause `bump_timeout` (title "Bumper never touched"): `until-bump on line 3 drove for 15.0 s without touching a wall, so the program went on to the next command.`
- New: when `snapshot.level.powerMatters` is true, the slip text gets one more sentence: `Lower power asks the floor for less force.` Every other existing text stays byte-identical.

### coach.js
See section 11. Exports `coach`, `createSearch`, `generateEdits`, `applyEdits`, `LIMITS` (`CANDIDATE_CAP`, `SCALE_FACTORS`, `TURN_DELTAS`, `WAITS`, `MAX_EDITS`).

### ui.js
- Wires DOM to the modules. Holds `{level, sim, tel, speed}`. `requestAnimationFrame` loop with an accumulator: `steps = floor(acc / DT)` where `acc += frameSeconds * speed` (cap 0.25 s per frame so a hidden tab does not spiral). Drawing never changes simulation state.
- Draws: arena (walls, slick cells, goal, robot, sensor ray) on one canvas; telemetry graph on another canvas using margins reserved for axes and legend; panel text as DOM text, not canvas.

## 9. Test plan summary
- Unit tests: parser accept/reject cases and messages; motor equations at known points (stall current `Vt / MOTOR_R`, zero torque at no-load); battery sag; slip threshold; collision; sensor; each level's reference program passes; explain text for each cause.
- Property tests (seeded PRNG, 200 to 1000 cases each): parser never throws on random text; battery charge never increases; simulation is deterministic; speed never exceeds `V_NL`; robot never ends inside a wall; no NaN in state; telemetry never exceeds 1200 samples.
- Added with R9 to R13: golden-run compatibility (section 12); power and bumper unit and property tests; level structure and tuning tests for all 9 levels and their layouts; generator property tests over all 150 seeds; coach on 10 generated levels. Target: the whole suite stays under about 30 s.

## 10. Tuning log (task 8)

Changes from the original starting values, with the reason. Everything not listed here is unchanged.

| Item | Old | New | Reason |
|---|---|---|---|
| Level 1 battery capacity | 20 C | 3 C | The reference run used 0.48 C, so 20 C could never matter. Now 16 percent used, and a wall push runs it flat in about 3 s. |
| Level 2 battery capacity | 10 C | 2.5 C | Reference uses 1.15 C (46 percent). |
| Level 3 battery capacity | 6 C | 1.5 C | Reference uses 0.78 C (52 percent). Keeps capacity falling with level number. |
| Level 1 time limit | 20 s | 12 s | Reference finishes in 5.9 s (49 percent). |
| Level 2 time limit | 40 s | 25 s | Reference finishes in 12.9 s (52 percent). |
| Level 3 time limit | 45 s | 22 s | Reference finishes in 10.8 s (49 percent). |
| `TURN_SLOW_ZONE` | (did not exist) | 0.8 rad | Without it, a turn could miss by up to 4 degrees because the robot moves up to 5 degrees per step at full turn speed. Slowing near the target cuts the error to about 1.5 degrees. |
| `TURN_SLOW_DUTY` | (did not exist) | 0.3 | Same reason. Chosen from a sweep of zone 0.8 or 1.0, duty 0.25 or 0.3, and `TURN_BRAKE_TAU` 0.08 to 0.11. |
| Slip model (section 4, step 4) | the wheel's direction of friction followed the sign of (wheel speed - ground speed) | friction follows the sign of the motor force, and the wheel cannot fall behind the ground | Bug found by a unit test: while slipping, the heavy wheel spun up more slowly than the body accelerated, so the wheel lagged the ground and friction flipped to a braking force. At mu 0.4 the robot's speed dropped from 0.065 m/s back to 0 on the second step. |
| `distance_to_goal` | undefined | distance to goal-zone center | Needed a definite meaning for explain.js. |

`TURN_BRAKE_TAU` (0.10 s), `BRAKE_TAU` (0.13 s), and every motor, battery and friction constant were checked and kept.

Known physical limits of the model:
- Cruising draws about 0.03 A in total, while both motors stalled against a wall draw about 0.84 A, so the battery drains about 25 times faster against a wall than while cruising. Cruise current is low because there is little drag and no rolling resistance.
- `J_WHEEL` (0.0005 kg m^2) is about 20 times the inertia of a real 3 cm wheel. It is kept because a realistic value gives a wheel time constant (about 0.004 s) shorter than the 1/60 s step, which makes the explicit integration unstable. As a result, a slipping wheel spins up slowly and only runs a few cm/s ahead of the ground. Slip mainly shows up as acceleration limited by friction, not as a visibly spinning wheel.
- Ignoring wheel inertia while gripping means the slip threshold is a little lower than a real robot's.
- At the original slick friction (0.25), slip barely changes outcomes, because braking from cruise needs about the same distance with or without slip (0.079 m planned, 0.076 m friction-limited). That is why chapter 2 uses ice (about 0.08) and long legs after turns. Task 26 adds its tuning rows here.

### Task 26 tuning (chapters 2 and 3)

| Item | Old | New | Reason |
|---|---|---|---|
| Level 4 battery | 2.5 C | 3.5 C | At friction x0.9 the reference used 71% of 2.5 C. Charge used is not smooth in capacity (75% at 2.9 C, 51% at 3.0 C, because a fuller battery keeps a higher voltage and the robot slips more), so 3.5 C was picked from the middle of the stable range 3.0 to 4.0 C. Measured at x0.9: 51% of the battery; full power still runs flat at x0.9, x1.0 and x1.1. |
| Level 4 time limit | 40 s | 44 s | At x0.9 the reference took 72% of 40 s; now 64%. |
| Level 4 battery (overnight polish) | 3.5 C | 4.0 C | A 0.05 C scan from 2.6 to 4.6 C found two sudden jumps in charge use: at friction x0.9 between 2.95 and 3.00 C (75.0% to 51.2%), and at x1.0 between 3.30 and 3.35 C (42.9% to 30.9%). 3.5 C was only 0.15 C above the second jump. From 3.9 to 4.1 C the x0.9 charge use varies by at most 1.1 points within +-0.25 C, x1.0 changes smoothly (28.3 to 28.9%), and the nearest jump is 0.6 C away. At 4.0 C the reference uses 48.3% of the battery and 64.6% of the time at x0.9, 28.6% and 61.2% at x1.0, and 25.4% and 60.5% at x1.1. Full power still runs flat at all three. |
| Level 6 map | straight 6-cell ice leg between dry corners (14 x 10) | dry start, icy corner, 7 ice cells south, icy corner, 8 ice cells east, dry finish (18 x 10) | On the old map ice friction had no effect at all: the robot accelerated and braked on dry floor and needed no grip on the ice. At ice friction 0.04, 0.05, 0.06 and 0.08 full power passed in 17.1 s (faster than the reference). A search of 54 passing shapes found this one. |
| Level 6 battery | 3 C | 1.8 C | Full power uses about 1.7 to 1.9 C on the new map, the reference about 1.2 C. 1.8 C runs full power flat at x0.9, x1.0 and x1.1 and leaves the reference 33% spare. |
| Level 6 time limit | 30 s | 46 s | The new map is longer. The reference takes 69% of 46 s at x0.9. |
| Level 6 reference | `forward 250` `right 90` `power 60` `forward 350` `power 100` `left 90` `forward 300` | `forward 150` `power 60` `right 90` `forward 350` `left 90` `forward 400` `power 100` `forward 200` | Matches the new map. |
| Level 9 battery | 3 C | 3.5 C | The reference used 74.7% on layout C, too close to the 75% limit. |
| Task 26 test text for level 6 (authorized change) | "Level 6: power 60 everywhere fails on time." | "Level 6: the reference uses two power values, and power 60 everywhere is at least 8 percent slower than the reference." | Authorized by the user for level 6 only. No measured level 6 shape (410 before, 54 passing now) let full power fail and power 60 everywhere time out while keeping the 75% margin. |
| `LIMITS.MULTI_LAYOUT` (R8.17) | search | search (kept) | The chapter 3 coach test (6 searches over 3 layouts) took about 2.7 s, under the 15 s limit. |

Chapter 3 limits are loose: references use 19 to 52 percent of the time limit. They pass the 75 percent rule, so they were not tightened.

## 11. Auto-Fix Coach (`coach.js`)

The coach is a deterministic search over small numeric edits. It runs the real simulation on each candidate and keeps the best one that passes. It has no learned model, no randomness and no network access. It never reads `level.reference`.

### Constants (`LIMITS`)

| Name | Value | Meaning |
|---|---|---|
| `CANDIDATE_CAP` | 3000 | most candidates simulated per request |
| `MAX_EDITS` | 2 | most edits in one candidate |
| `SCALE_FACTORS` | 0.5, 0.75, 0.9, 1.1, 1.25, 1.5, 2 | for `forward` and `back` |
| `TURN_DELTAS` | -5, 5, -10, 10, -15, 15, -20, 20, -30, 30, -45, 45 degrees | for `left` and `right` |
| `WAITS` | 0.5, 1 s | inserted before `left` and `right` |

### Edits

An edit is `{ line, kind, start, end, insert, before, after, size, text }`. It replaces the characters `start..end` of the program text with `insert` (for a wait, `start === end`, so nothing is removed).

`generateEdits(text)` parses with `{ positions: true }` and walks the command nodes in source order (including nodes inside `repeat` and `if` bodies). For each node it emits, in this order:

- `forward` / `back` with `n > 0`: for each factor `f`, `n' = round(n * f)` clamped to 1..1000. Skip when `n' === n` or `n'` was already emitted for this node. `size = |n' - n| / n`.
- `left` / `right`: for each delta `d`, `n' = n + d`. Skip when `n' < 0`, `n' > 3600` or `n' === n`. `size = |d| / 90`.
- `left` / `right`: for each wait `w`, insert `wait w ` immediately before the keyword, on the same line, so line numbers do not change. `size = w / 2`.

Example sizes: scaling 50 to 100 is 1.0, a 10 degree change is 0.11, `wait 0.5` is 0.25.

`applyEdits(text, edits)` applies edits in descending `start` order and returns the new text. Edits in one candidate always target different nodes, so they never overlap. An edit inside a `repeat` body changes every pass of the loop, and its `text` says so.

### Search

1. Parse. On a parse error return `found: false` with the first error.
2. Run the original program with `runToEnd`. If it passes, return `found: false` ("already passes"). This run is the "before" run and does not count toward the cap.
3. **Singles:** simulate every single edit in generation order, stopping at the cap.
4. **Pairs** (only if no single edit passed and the cap is not reached): build all pairs of single edits on different nodes. Sort them by `(size1 + size2, index1, index2)`. Simulate them in that order until the cap is reached. Once a pair passes, finish only the pairs with the same combined size, then stop.
5. **Rank** the passing candidates by `(number of edits, total size, finish time t, charge used, generation index)` and take the first. Every key is a number from the simulation or the generation order, so the result is fully deterministic.

`createSearch(level, text)` returns `{ step(maxCandidates), done, progress: { tried, cap }, result() }`. The UI calls `step` once per frame with as many candidates as fit in about 12 ms of work. `coach(level, text)` is `createSearch` run to completion. Both must give byte-identical results (same `JSON.stringify`).

Measured cost: 0.6 to 1.3 ms per candidate in Node (346 to 1320 steps), so a full 3000-candidate search takes 2 to 4 s. That is why the UI spreads it over frames.

### Result

`coach(level, text) -> { found, program, edits, explanation, tried }`

- `program`: the edited text when `found`, otherwise the original text.
- `edits`: the chosen edits, each with `text` such as `Line 3: forward 50 -> forward 100`.
- `tried`: how many candidates were simulated (at most 3000).
- `explanation`: plain sentences, every number taken from the two runs' events and states and formatted with `explain.fmt`:
  - Before: the root cause sentence from `explain()` of the original run, plus its end time and battery used as a percentage (`after using 15% of the battery`).
  - Change: the edit texts.
  - After: finish time and battery used as a percentage of capacity (`using 16% of the battery`). On several layouts: the slowest time and the most battery used.
  - Comparison: one line per event type that occurred in either run (stall duration and current, slip count and peak force, collision count), for example `Stall: 3.5 s at 0.72 A before, none after.`
  - Search: how many candidates were tried and how many passed.

When nothing passes: `Tried 3000 small changes to distances, turn angles and waits, and none reached the goal. The closest ended 42 cm from the goal (Line 5: forward 100 -> forward 150). The program probably needs a different command, not a different number.` When the cap is reached, the message says the search stopped at the limit.

When the program has no distance, turn or wait to change, nothing is tried: `found: false`, `tried: 0` and `This program has no distances or turn angles to change, so the coach cannot suggest a fix. Add commands that move the robot toward the goal.`

`coach` never throws. Bad input returns `found: false` with an explanation.

### UI

After a FAIL, the "Why did it fail?" panel shows a "SUGGEST A FIX" button. Pressing it locks the editor, runs the search a little each frame, and shows `Trying changes... 400 / 3000`. The result replaces the button: the edits, the explanation, and an "APPLY FIX" button that puts the edited program in the editor (edited lines highlighted in the gutter) without running it. Reset cancels the search. The button label and help text describe what the coach does ("tries small changes to your numbers and simulates each one") and never use the words AI, language model or machine learning.

### Power edits and layouts (added with R9 to R11)

Power edits, with sizes on the same scale as the other edits:
- `power-change` (always available): for each existing `power N` node, set it to each value in `POWER_VALUES` = 30, 40, 50, 60, 70, 80, 90, 100, skipping `N`. `size = |N' - N| / 100`.
- `power-insert` (only when `level.powerMatters` is true): insert `power P ` before any `forward`, `back`, `left`, `right` or `until-bump`, on the same line, for `P` in `POWER_INSERTS` = 60, 80. `size = (100 - P) / 100` (0.4 or 0.2). The edit text says it applies "from line N on", because power stays set.

`until-bump` and `if bumped` have no numbers, so they get no edits of their own.

Power first (R8.18): after the "before" run, `createSearch` takes the root cause from `explain()` of the first failing layout. If it is `slip` and any layout has `powerMatters`, the search runs a `power` phase before the normal singles: it simulates only the `power` and `power-insert` edits, in generation order. If one passes, the best of them by the normal ranking wins and the search ends. Otherwise the singles phase runs as usual, skipping the edits already tried, and then the pairs. In this mode the explanation adds the line `Power first: wheel slip was the root cause on a level where power matters, so power changes were tried before angles and distances.` just before the final "Tried ..." line. On any other root cause, or without `powerMatters`, nothing changes. Chapter 1 levels never have `powerMatters`, so the golden coach results stay byte-identical.

`generateEdits(text, options)`: `options.powerInsert` turns on power inserts; `createSearch` passes `powerInsert: level.powerMatters === true`. Called without options, `generateEdits(text)` returns exactly today's list for programs without `power` (the existing test that expects 21 edits for `forward 50 / left 90` stays as it is).

Layouts: `createSearch(levelOrLevels, text)` also accepts an array of built levels (the 3 layouts of a chapter 3 level). A candidate passes only if it passes every layout. For ranking it uses the largest finish time and the largest charge used across layouts. "Closest" for an honest failure uses each candidate's worst layout distance. The explanation quotes the first failing layout of the original run and prefixes its lines with the layout, for example `Before (layout B): ...`. A single level behaves exactly as today. A search over 3 layouts costs about 3 times as much per candidate; the 3000-candidate cap is unchanged.

Multi-layout fallback (R8.17): `LIMITS.MULTI_LAYOUT` is `'search'` by default. If task 26 finds that the coach test on chapter 3 takes more than 15 s, it is set to `'off'`. Then `createSearch` with more than one layout returns at once with `{ found: false, program: text, edits: [], explanation: 'No suggestion for multi-layout levels.', tried: 0 }`, and the UI shows that text in place of the search. Task 26 records the measured time and the setting in section 10.

Compatibility: chapter 1 levels have `powerMatters` false and one layout, so the coach produces byte-identical results there. Task 23 checks this against the recorded coach outputs in the golden fixture (section 12).

## 12. Compatibility check (golden runs)

The first step of task 19, before `lang.js` or `sim.js` change, is to write `scripts/record-golden.js` and record `tests/fixtures/golden-runs.json` with today's code:
- every chapter 1 reference program and the careless programs from `tests/tuning.test.js`, on their levels;
- 150 random valid programs from the generator in `tests/sim.property.test.js` (fixed seed 300000) on levels 1 to 3;
- the `coach()` result for 20 failing programs on levels 1 to 3.

For each run it stores the level id, the program text, the result, the event log and the final state (original keys only). `tests/compat.test.js` re-runs everything with the new code and requires `JSON.stringify` equality. The fixture is committed and never regenerated after the change. If a later task needs it regenerated, that is a behavior change and must be raised with the user.

## 13. Challenge Mode generator (`gen.js`)

`generate(seed)` returns a level definition in the same shape as `ALL_LEVELS` entries: `{ id: 1000 + seed, seed, name: 'Challenge ' + seed, chapter: 'challenge', title, objective, hint, facts, map, capacity, timeLimit, slickMu, powerMatters, reference, attempts, fallback }`. It never throws. A seed that is not a whole number from 1 to 150 is rounded and clamped, and a seed that is not a finite number (`NaN`, `Infinity`) becomes 1.

Randomness: `makeRng(seed)` is mulberry32, written inside `gen.js` (the copy in `tests/helpers.js` is for tests only). No `Math.random`, no clock.

`difficulty(seed)`:
- `turns = min(10, 1 + floor((seed - 1) / 15))`: seeds 1 to 15 have 1 turn; seeds 136 to 150 have 10.
- segment length 2 to 5 cells (2 to 4 when `turns >= 7`, so long paths still fit).
- slick chance per segment after the first: 0 below seed 31, then `min(0.5, (seed - 30) / 120)`.
- floor type of slick segments: friction 0.25 for seeds 31 to 90, ice (0.08) from seed 91.

Path: the grid is at most 15 by 11 cells including the border wall. The start is a floor cell heading east. Each segment picks a length and, after the first, a left or right turn. A segment is accepted only if every new cell is inside the border and is not next to (4-neighbour) any earlier path cell except the cell it continues from, so corridors are always separated by a wall. Up to 50 tries per segment, then the attempt restarts. The last cell of the path is `G`. Every other cell is `#`.

Reference program, derived from the same path: for each segment, `forward (length * 50)`, then `right 90` or `left 90` before the next segment. On ice levels, `power 60` comes before the first command of an ice segment and `power 100` before the first command of the next normal segment; `powerMatters` is true.

Budget, by simulation:
1. Run the reference with capacity 1000 C and time limit 1000 s, which gives time `T` and charge `U`.
2. `capacity = max(0.5, ceil(U / 0.65 / 0.05) * 0.05)` and `timeLimit = max(10, ceil(T / 0.65))`.
3. Re-run with those values. Accept if it passes with `t <= 0.75 * timeLimit` and `used <= 0.75 * capacity`. Otherwise grow both by about 10% (capacity: x 1.1 rounded to 0.05 C, plus 0.05 C; time: x 1.1 rounded up) and repeat, at most 8 times. (A smaller battery sags sooner and slows the robot, so step 3 is needed.)
4. If it still fails, start a new attempt with sub-seed `seed * 100 + attempt`, at most 20 attempts. As a last resort return a fixed 4-cell straight corridor with `fallback: true`. A test requires `fallback === false` for all 150 seeds.

Title, objective and hint come from `describe(seed, facts)` (section 16), for example seed 97: title `Challenge 97: 7 turns, 1 icy patch`, objective `Follow a winding path of 1150 cm to the goal.`, hint `Lower power before the icy patch and raise it after.`

## 14. UI additions (R13)

- **Level picker:** one `<select>` with `<optgroup>` labels "Chapter 1: Basics", "Chapter 2: Grip and Power", "Chapter 3: Bumpers" and "Challenge". The "Challenge" group has one entry, "Challenge 1-150". Choosing it shows a seed row: `SEED [17] PREV NEXT` with a number field limited to 1 to 150. PREV and NEXT are text buttons. Changing the seed builds `gen.generate(seed)` and loads it. The arena header shows `Challenge 17 (seed 17)` and the hint line shows the generator's hint.
- **Layouts:** on chapter 3 levels the visible run uses layout A. When it ends, layouts B and C run at once with `runToEnd`; today a level run takes 0.6 to 1.3 ms in Node, so this is instant. A row of chips under the status line shows `LAYOUTS  A PASS  B FAIL  C PASS`, using text labels as well as colour. Clicking a chip replays that layout visibly. The run passes only if all chips pass. The panel explains the first failing layout, and the layouts are named only by the chips plus one label after them, `showing B`. The headline is `FAIL: Stalled against a wall (at 4.2 s)`; a multi-layout pass reads `PASS on all 3 layouts. Slowest: Reached the goal in 8.1 s ...`. The hint ends with `3 layouts (A, B, C): your program must pass all of them.` The coach's explanation still names the layout (`Before (layout B): ...`, R8.16).
- **Readout:** since R15.2 the detail line is in the TELEMETRY tab (`telemetryDetail`): `speed 0.43 m/s   current 0.30 A` / `sensor 36 cm   power 60%`, plus `BUMPER PRESSED` while pressed.
- **Robot drawing:** a front bumper arc in front of the shell, drawn amber while pressed.
- **Help:** add `power 60  ; percent, 10 to 100`, `until-bump`, and `if bumped [ ... ]`.
- **Arena sizing:** `arenaHeight` and `fitTransform` already handle any map size. Challenge maps are at most 15 by 11 cells.
- **Out of scope:** 3D, sound, accounts, saving to files or a server. (The editor remembers each level's program in browser storage, R15.15.)
- **Canvas colours:** the arena and graph use `#030603` for the plot background (a shade darker than the page `#050805`), `#0d2e3a` with `#1d5f75` hatch for slick floor and `#5fb8d0` hatch for ice. These are canvas fills, not text; text contrast rules apply to page text.
- **Other UI:** a boot screen types the title (skipped with `#skipboot` or reduced motion). URL hash options for demos and checks: `#level=4`, `#level=c75` or `#level=challenge&seed=75`, `#code=...`, `#speed=2`, `#autorun` with `&t=SECONDS`, `#skipboot`. The jump-to buttons load their own lesson starters (`shortcutList`): Basics shows a passing run, the others fail in the way their chapter teaches.

## 15. Objectives, export, shortcuts and tooling (tasks 33 to 38)

**Objectives.** Level definitions gain `title`, `objective` and `hint`, shown in one block above the arena (title on its own line, then the objective, then the hint in muted text). Generated levels use templates filled from facts: `turns`, `slickPatches`, `icePatches` and path length in metres. Example (seed 97): title `Challenge 97: 7 turns, 1 icy patch`; objective `Follow a winding path of 1150 cm to the goal.` (section 16); hint `Lower power before the icy patch and raise it after.`, or `Count the turns: right, left, left, right, ...` when there is no ice.

**Export (`export.js`, no DOM).** `toCpp(programOrText, { title })` returns `{ ok, code, errors }`. Structure of the output:
- a header comment: generated by Logo for Robots, uncalibrated, tune on a real robot;
- `const` timing values with a "derived from the simulator, uncalibrated" comment on each: `MS_PER_CM`, `MS_PER_DEG`, `CRUISE_PWM` (0 to 255 from `CRUISE_DUTY`), `TURN_PWM`, `WALL_AHEAD_CM` (35), `UNTIL_BUMP_MAX_MS` (15000);
- declarations of the board functions the user provides: `setMotorPwm(int left, int right)` (signed -255 to 255), `int readDistanceCm()`, `bool bumperPressed()`, `void delayMs(unsigned long)`, `unsigned long millisNow()`;
- one `runProgram()` function with one statement block per command and a `// line N` comment.

Mapping (as built the statements go through small helpers `driveFor(left, right, ms)`, `msFor(...)` and `scaled(pwm)`, and `checkBumped()` for `if bumped`; the effect is as follows): `forward N` gives `setMotorPwm(p, p); delayMs(N * MS_PER_CM / power); setMotorPwm(0, 0);`. Turns work the same way with opposite signs. `repeat N [...]` becomes `for (int iK = 0; iK < N; iK++) { ... }`. `if wall-ahead` becomes `if (readDistanceCm() < WALL_AHEAD_CM) { ... }`. `if bumped` uses a `bumped` flag that is set whenever `bumperPressed()` is polled true and cleared on read. `until-bump` becomes a loop that drives until `bumperPressed()` or `UNTIL_BUMP_MAX_MS`. `power N` sets a `power` variable. `wait N` becomes `delayMs(N * 1000)`. The timing values come from simulating `forward 100` and `left 90` at power 100 once, including acceleration and braking. No third-party brand names appear in the output or the UI.

**Judge shortcuts.** One button row above the editor; each button calls the same load function as the picker.

**`tools/sim-mcp/`.** `server.js` reads newline-delimited JSON-RPC 2.0 on stdin and writes responses on stdout. It handles `initialize`, `tools/list` and `tools/call` for the three tools, and returns errors as tool results. It requires the app's logic files from `../../`. It is not loaded by `index.html` and has no dependencies. The README shows an `mcp.json` entry (`command: "node"`, `args: ["tools/sim-mcp/server.js"]`).

**Second hook.** `.kiro/hooks/run-level-tests-on-save.json`, in the same `v1` format as `run-tests-on-save.json`. It runs five files: `levels`, `levels.chapters`, `levels.tuning`, `gen` and `gen.property`. The first hook runs a fast subset of 19 files in about 3 s (pinned in `tests/hooks.test.js`, listed in the README); the full suite runs before commits.

**Browser global.** `export.js` attaches to `LFR.exporter` (`export` is a reserved word). The logic files assign `root.LFR.<key> = api` directly instead of `Object.assign`; the effect is the same.

## 16. UX redesign (R15)

**Zones.** `main` has three columns: left `calc(36ch + 3.2em + 64px)` (36 characters of code plus the gutter, padding and a scrollbar), center flexible (arena zone), right `minmax(300px, 340px)` (tabs). Below 1440 px the right zone stays a column; below 1180 px it moves under the other two (125% or 150% zoom on a 1366 px screen), and the arena is sized from the available height, so the arena, status line and current tab fit in 768 px. The right panel scrolls inside itself (`max-height: calc(100vh - header)`, `overflow: auto`).

**Status line** (pure helper `statusStrip(state, events, result, phase, stallTime, rootType)`, phase `'ready'`, `'running'` or `'ended'`): `t 4.2 s  |  SLIPPING  |  slips so far: 3`. The state word is chosen in this order:
- Ended: GOAL (pass). On a failure with a known root cause (`rootType`, the first cause from `explain()`) the word names that cause, so the status line agrees with DIAGNOSIS: stall STALLED, slip SLIPPING, battery_flat OUT OF BATTERY, timeout TIMEOUT, bump_timeout and program_ended STOPPED. Without `rootType`: OUT OF BATTERY (`battery_flat`), TIMEOUT (`timeout`), STALLED (a `stall` event), otherwise STOPPED.
- Running: STALLED if `stallTime >= STALL_TIME`, SLIPPING if a wheel is slipping, otherwise RUNNING.
- Before a run: READY.

The slip count is the number of `slip` events so far. The detail line (speed, current, sensor in cm, power, bumper) is in the TELEMETRY tab (`telemetryDetail`). The failure headline (`statusLine`) is `FAIL: <title> (at T s)` and appears once, at the top of DIAGNOSIS; a cause tag (`ROOT CAUSE at T s`, `ALSO at T s`) appears only when there is more than one cause.

**Level text** (`gen.js`):
- Patches are counted from the map: contiguous runs of `o` cells in path order.
- Length is the sum of the reference's `forward` distances.
- The objective says "Follow a winding path of 1400 cm to the goal." when the path has turns, and "Drive down a straight 150 cm corridor to the goal." when it has none (lengths in whole cm).
- Ice levels say "icy patch"; slick levels say "slick patch".

**Legend:** the floor entry reads "ice" when `slickMu < 0.2` and there are slick cells, "slick floor" otherwise, and is hidden when the level has no slick cells.

**Starters** (pure helper `buggyStarter(level)`):
- Find the last command with a number in the reference: `forward`, `back`, `left`, `right` or `wait`. If no reduction of it fails (seeds 107 and 132 reach the goal before it runs), try the command before it, and so on.
- Reduce it: distances and waits are halved (at least 1), turns lose 45 degrees (at least 1).
- If the result still passes, try a quarter, then 1. Tests require a failure for every level and every seed checked.
- Comments: `; starter: has a small bug`, then the title and `Goal: <objective>` wrapped by `wrapComment` into lines of at most 36 characters.
- A program the user already edited for the level is shown instead (R15.15). The jump-to buttons use `shortcutList`'s own starters.

**Tabs.** Two buttons with `role="tab"` and `aria-selected`, and panels with `role="tabpanel"`. A pure helper `tabForState(state)` returns `'telemetry'` while running, `'diagnosis'` for fail or pass (the RESULT banner and Next level, `nextLevelKey`), and keeps the current tab before a run. The arrow keys move between tabs.

**Guide line:** a pure helper `guideText(phase)` with the texts in R15.9: `ready`, `running`, `fail`, `pass`, `fix` (a suggested fix is shown) and `applied` (after APPLY FIX, until the next run). Before the first run DIAGNOSIS shows only "No run yet.". During Watch demo the guide line shows the tour caption (section 18).

**Commands popover:** a `<button aria-expanded>` that opens a small box anchored under it. Esc or a click outside closes it, and focus returns to the button.

**Export button:** a pure helper `exportState(text)` returns `{enabled, title}`, enabled when `parse(text).ok`; re-checked on every input. Running does not disable it.

**Diagnosis markers:**
- The trail stores `{x, y, t}`.
- A pure helper `positionAt(trail, t)` returns the trail point nearest in time, with linear interpolation between neighbours, clamped to the ends, and `null` for an empty trail.
- Clicking a cause sets `app.marker = {x, y, t, kind}`. The arena draws a ring (red, amber for a slip); the cause and time (`STALL at 4.5 s`) go in a legend entry under the arena, so no text is drawn on the maze. The trail kept for this (`app.track`, every 3rd step) is never trimmed.
- The slip bar is a DOM bar, with widths proportional to required and limit forces (`slipBar`). Its caption `asked for X N, grip limit Y N` is the only place those numbers appear; `slipCauseText` removes them from the cause sentence above it.

**Ghost path:** when the coach finds a fix, the UI re-simulates the fixed program on the shown layout with the existing recorder, and keeps only its trail as `app.ghost`. The arena draws it dashed in a muted colour, under the real trail. The legend shows "suggested path" while a ghost exists. Apply, Undo, Reset or a level change clears it.
## 17. As built: details not in the sections above

Documentation only; recorded after the spec audit (`.kiro/spec-audit.md`, C8, C12).

- `sim.js`:
  - Non-forced events (slip, collision, stall) stop being recorded after `MAX_EVENTS = 500`; end events (goal, timeout, battery_flat, program_ended) are always recorded.
  - A level without a capacity uses `C.DEFAULT_CAPACITY` (10 C).
  - `state.steps` counts steps, and `state.t = steps * DT`. `state.stallTime` is how long the current stall has lasted.
  - The program counts as ended when its commands are done and `|v| < STALL_SPEED` and `|w| < 0.05`.
  - `createSim(level, program, opts)` takes an optional third argument for tests (`opts.duties` drives the motors directly).
- `coach.js`:
  - Turn edits round to 2 decimals.
  - At most `ATTEMPT_LIMIT * CANDIDATE_CAP` (4 x 3000) edited texts are built, counting ones that do not parse.
  - `progress` is `{tried, cap, phase}`.
  - Each edit also carries `node` and `index`.

## 18. Watch demo (R16)

- The tour is data: `TOUR_STEPS` in `ui.js`, nine steps of `{action, caption, wait?, hold}`.
  - Actions: `load`, `run`, `diagnosis`, `cause`, `suggest`, `apply`, `run`, `pass`, `end`.
  - Each action calls the function the matching button calls.
  - `wait: 'run'` waits for the run to end, and `wait: 'coach'` waits for the search to finish.
  - `hold` is the pause in ms after the step.
- Speed: 4x (`TOUR_SPEED`). `tourEstimate(steps, runSeconds, coachMs)` gives an upper estimate (about 25 s for level 1).
- Lock: while playing, the rest of the page is `inert`, and a capture-phase listener drops every other click, change, input and key event. Esc and the Stop button end the tour.
- Storage: `app.store` is swapped for `readOnlyStore(store)` (reads pass through, writes do nothing).
- Restore: on the end, Stop or Esc, the run or coach search is reset, then the saved level, program text, tab and speed are restored.
- Timeout: a run waits for its own time limit at 4x plus 5 s, and the coach waits up to `TOUR_WAIT_LIMIT_MS` (20 s); a longer wait ends the tour the same way.
## 19. Chapter themes, component cards and arena polish (R17)
- Themes: `chapterTheme(level)` returns `{ id, name, accent }` (`basics`, `grip`, `bumpers`, `challenge`). `ui.js` sets `data-chapter` on `<body>`; `style.css` maps it to `--accent`. The header badge (`#chapter-badge`) shows the chapter name, and `#passed-count` shows `passedCount(passed)` as "Levels passed N/9".
- Mechanics: `MECHANICS` lists seven ids in order (`motors`, `ice`, `power`, `wall-ahead`, `bumper`, `layouts`, `challenge`), each with a title, one sentence and one example line that parses. `mechanicsOf(level, layouts)` reads them from the map (ice: `floorLegend` is "ice"; layouts: more than one layout; challenge: the chapter) and the reference program (`power`, `wall-ahead`, `until-bump` or `bumped`); every level has `motors`. `newMechanics(level, layouts, defs)` is what the level uses that no earlier handpicked level used; a challenge seed has `challenge`. `introQueue(newOnes, seen)` drops seen ones.
- Storage: `lfr.seen` holds a JSON list, read by `parseSeen` (known ids only, at most 4000 characters, duplicates dropped). The tour store is read-only, so Watch demo never marks a card seen.
- Cards: one `<dialog id="components-dialog">` with a list of the seven mechanics and the card (title, sentence, a 160x90 canvas drawn by `drawMechanic(ctx, id, w, h)`, the example line, "Try this line" and UNDO). `appendLine(text, line)` is pure. UNDO keeps the text from before the last "Try this line".
- Arena: `marginPattern(chapter)` picks dots (Basics), plus signs (Grip and Power), small caution triangles (Bumpers; a short bar would look like the skid-mark swatch) or small rings (Challenge), drawn only where the canvas is outside the maze rectangle. The shell glow is `shellGlow(charge fraction)`; trail segments use `trailAlpha(speed)`.
- Celebration: `burstParticles(seed, n)` gives fixed directions and speeds (no `Math.random`), drawn clipped to the goal rectangle for `BURST_MS` (1200 ms) after a pass, or once as a still frame with reduced motion.
