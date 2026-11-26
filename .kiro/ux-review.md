# ux-reviewer findings (end of the UX redesign run)

Date: 2026-11-25. Agent: `.kiro/agents/ux-reviewer.md` (read-only: it can read files and images, and cannot write files or run commands). It was run once, on `docs/screenshots/ux2/after/`.

**Coverage, as the reviewer reported it:** it read 7 screenshots at 1366x768@100: ready, fail-stall, fail-short, coach, fail-slip, running and fail-layout. It did not read pass, fail-timeout, export, challenge, commands-open, marker, bumper-ready, long-program, or any other window size. Nothing it read needed page scrolling.

## Findings (verbatim in substance, lightly shortened) and what was done

| # | Severity | Finding | Response |
|---|---|---|---|
| 1 | HIGH | fail-stall and fail-layout: the status line said `OUT OF BATTERY` while DIAGNOSIS said `FAIL: Stalled against a wall (root cause ...)`, so two lines named different causes. | **Fixed.** After a failed run the status word now names DIAGNOSIS's root cause (STALLED, SLIPPING, TIMEOUT, OUT OF BATTERY, STOPPED). A new unit test covers stall, timeout, short and slip runs, and the screenshots were regenerated. |
| 2 | MEDIUM | coach: the guide line still says "It failed. See DIAGNOSIS, or try SUGGEST A FIX" after a fix is suggested. | Not changed. The four guide texts were specified exactly in the request. A fifth "fix ready" text would be a reasonable follow-up. |
| 3 | LOW | slip: the numbers appear in the cause text and again in the bar caption. | Not changed. The request asked for the bar to show "asked for X N, grip limit Y N" with the event numbers. |
| 4 | MEDIUM | ready: the three-step list in DIAGNOSIS is a second instruction next to the guide line. | Not changed. The request asked for exactly those three lines before the first run. |
| 5 | MEDIUM | The JUMP TO bar adds five buttons to the first screen; "Challenge 75/150" are unexplained. | Not changed. The request asked for these labels. Each button has a tooltip saying what it loads. |
| 6 | MEDIUM | fail-layout: the layout is named four times (tab tag, verdict, note, chip); the amber layouts paragraph has no WARN label. | Not changed in this run. Logged as a follow-up: the "Layout B:" note above the causes repeats the verdict line and could go. |
| 7 | LOW | "(root cause, at 4.2 s)" and "LIKELY ROOT CAUSE at 4.2 s" repeat. | Not changed (explanation wording predates this run). Follow-up. |
| 8 | LOW | running: battery shown twice (gauge and graph line). | Not changed. The gauge also shows volts and the graph shows history. |
| 9 | MEDIUM | "0.48 C of 3.00 C": a beginner reads C as Celsius; telemetry uses % and V. | Not changed. The COMMANDS list explains that C means coulombs. A follow-up could write "coulombs" in full in the coach text. |
| 10 | MEDIUM | "0.51 m short" while programs use cm with no unit. | Not changed. Follow-up: quote centimetres in "short of the goal". |
| 11 | MEDIUM | slip: N and friction unexplained; ASKED/GRIP bars have no scale. | Not changed. The bars share one scale and the numbers are in the caption. Follow-up: a one-line "N is newtons, a unit of force" note. |
| 12 | LOW | Level 4 objective "without spinning the wheels into the walls" is unclear and does not mention power. | Not changed. The hint mentions power; the objective deliberately does not give the answer away. |
| 13 | LOW | slip: the right panel is cut mid-line with no sign that it scrolls. | Not changed. The panel scrolls inside itself, as the layout rules allow. |
| 14 | LOW | Starter comments are cut off at the editor's right edge; empty last line. | Not changed. The editor scrolls sideways (no wrapping, so line numbers stay correct). The empty last line is the trailing newline of the starter. |
| 15 | LOW | coach: the "suggested path" legend entry wraps onto a second line. | Not changed. It does not overlap anything, and the audit found no clipping. |

## Categories where the reviewer found nothing

- No text over the maze, robot or graph lines.
- Failures carry text labels (FAIL, ALSO, A PASS / B FAIL / C FAIL).
- The legend matched the floor drawn ("ice" only on the ice level).
- The status line was one line with time, state and slips.
