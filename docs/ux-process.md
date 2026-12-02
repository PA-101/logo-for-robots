# UX process

How the user interface was checked and changed, in order. Commit hashes are from `git log` on `overnight`. Only things that happened are listed.

Where the details are:

- Every test assertion that was replaced because a requirement changed, with the old assertion, the new one and the reason: `.kiro/ux-report.md`.
- Run-by-run notes: `.kiro/build-report.md` and `.kiro/overnight-report.md`.

## 1. First visual audit (main build, Part 4)

- `scripts/audit.js` checks each state in the page:
  - horizontal scroll;
  - overflowing text;
  - elements outside their panel;
  - overlapping blocks;
  - tiny or stretched canvases;
  - text contrast below 7:1;
  - console errors.
- It shot 14 states in 7 size and zoom configurations: 1280x720, 1366x768 and 1920x1080 at 100%, and 1366x768 and 1920x1080 at 125% and 150%. That makes 98 states.
- **Before: 91 of 98 states had issues.** The worst: a horizontal scrollbar in 65 states (a fixed 1422 px grid), 3.7:1 line-number contrast in all, 5.4:1 failure-text contrast, and an "ARENALEVEL" header.
- **After: 0 of 98**, no console errors (`e47db6b`). Screenshots are in `docs/screenshots/before/` and `after/`.

## 2. First-time walkthrough (overnight run 2)

- A walkthrough script (later `scripts/e2e-ux.js`) at 1366x768 and 1920x1080 wrote 13 findings into `.kiro/ux-report.md` before any fix (`8e565a3`). The High ones:
  - switching level kept the previous level's program;
  - APPLY FIX left the old failure on screen and had no undo;
  - there was no instruction near RUN.
- All 13 were fixed in `e93671a`. They are checked by unit tests of pure helpers and 25 browser checks at both sizes.

## 3. UX redesign (R15, overnight run 3)

1. Spec first: R15, design section 16 and tasks 39 to 50 (`096c456`). Then the layout rules in the steering (`db892fd`) and the read-only `ux-reviewer` agent (`09da587`).
2. Claims were checked against the code before any change, and all three were true:
   - "slip no" was shown at the end of runs that had slipped;
   - 61 of 150 generated titles had the wrong patch count, and every objective called a winding path a "corridor";
   - levels 2 to 9 started with comment-only programs.
3. Built:
   - one status line and map-based level text (`b68265a`);
   - failing starters on every level (`cecebf1`);
   - three zones with DIAGNOSIS and TELEMETRY tabs, one guide line and a commands popover (`cc9ef5b`);
   - clickable causes, the slip force bar and the dashed suggested path (`33ca7ca`).
4. Visual audit (`196c552`). The audit gained three states, so it had 16 states in the same 7 configurations: 112 states.
   - **The first after-run: 99 of 112 states had issues.** Most were a false alarm, the graph canvas reported as tiny while its tab was hidden. The real ones: page scroll at 1366x768 on level 7, at 1920x1080 and at 1920x1080 with 125% zoom, and a commands popover wider than its column.
   - **After the fixes: 0 of 112.**
5. The `ux-reviewer` run (see section 4 below) and its one High fix (`4e13b5f`). Docs: `c53d678`.

## 4. The ux-reviewer agent run

- Agent: `.kiro/agents/ux-reviewer.md`, read-only (it reads files and images; writing and shell are denied).
- It was run once, on `docs/screenshots/ux2/after/`. It reported reading 7 screenshots at 1366x768.
- 15 findings. The response at the time is in `.kiro/ux-review.md`. The last column shows the ones fixed later, in the final polish.

| # | Severity | Finding (short) | At the time | Later |
|---|---|---|---|---|
| 1 | High | The status line said OUT OF BATTERY while DIAGNOSIS named a stall as the root cause | Fixed, with a test (`4e13b5f`) | |
| 2 | Medium | The guide line still said "It failed..." while a suggested fix was shown | Not changed (the texts were specified) | Fixed: polish 4 (`29879f4`) |
| 3 | Low | Slip numbers appeared twice in one card | Not changed (the caption was requested) | Fixed: polish 7 (`bfe31fd`) |
| 4 | Medium | The 3-step list in DIAGNOSIS was a second instruction | Not changed (it was requested) | Fixed: polish 3 (`fadd8b6`) |
| 5 | Medium | JUMP TO adds five buttons; "Challenge 75/150" unexplained | Not changed (requested; tooltips exist) | |
| 6 | Medium | The layout was named four times on bumper levels | Logged as a follow-up | Fixed: polish 6 (`d088e01`) |
| 7 | Low | "root cause" repeated in the headline and the tag | Not changed | Fixed: polish 2 (`1489db9`) |
| 8 | Low | Battery shown as both a gauge and a graph line | Not changed (the gauge also shows volts) | |
| 9 | Medium | "0.48 C of 3.00 C": C read as Celsius | Not changed | Fixed: polish 1, percentages (`7d0c971`) |
| 10 | Medium | "0.51 m short" while programs use cm | Not changed | Fixed: polish 1, cm (`7d0c971`) |
| 11 | Medium | N and friction unexplained; the bars have no scale | Not changed | |
| 12 | Low | Level 4's objective does not mention power | Not changed (the hint does) | |
| 13 | Low | The right panel is cut mid-line with no sign that it scrolls | Not changed (it scrolls inside) | |
| 14 | Low | Starter comments cut off at the editor edge | Not changed | Fixed: polish 5, 36-character comments and a wider editor (`c124925`) |
| 15 | Low | The "suggested path" legend entry wraps | Not changed | |

## 5. Final polish (9 items, `7d0c971` to `c37c4f7`)

1. cm and battery percentages in every text (`7d0c971`).
2. One failure headline; the root-cause tag only when there are several causes (`1489db9`).
3. "No run yet." instead of the 3-step list (`fadd8b6`).
4. Guide lines for a suggested fix and after APPLY FIX (`29879f4`).
5. Starter comments of at most 36 characters, and the editor sized to show them (`c124925`).
6. Bumper layouts named once (chips plus "showing B"); the layout sentence moved into the hint (`d088e01`).
7. Slip numbers shown once (`bfe31fd`).
8. A fast 3 s save hook (`04a6baf`).
9. Visual audit (`c37c4f7`). The first pass flagged 105 of 112 states, all from the visually hidden LEVEL label, which is 1 px wide on purpose. The audit now skips `.sr-only` text in that check. After that: **0 of 112**.

## 6. Spec auditor (final run)

- Agent: `.kiro/agents/spec-auditor.md`, read-only. It was run once as a sub-agent (`ff2ed26`), and its report with a check of every finding is in `.kiro/spec-audit.md`.
- Results:
  - two requirements had no test, and tests were added (`ada0b21`);
  - documentation drift in the requirements, design and tasks was fixed (`7ca3034`);
  - one finding was wrong;
  - none was a bug in the app.

## 7. Soak test (final run)

- `scripts/e2e-soak.js` (`d59d2db`) drives the real UI from a file path at 1366x768.
- **55 of 55 checks passed**, about 11 minutes, no console errors. It checked:
  - all 9 reference programs;
  - all 9 starters with the coach;
  - 25 random challenge seeds;
  - storage that throws;
  - a rapid double-click on RUN, RESET mid-run, a level change mid-run, a resize mid-run and a hidden tab mid-run;
  - an empty program;
  - the 2000-command limit.
- No app bugs. Two problems in the script itself were fixed: a fixed wait that was too short for seed 142, and the ordering of the hidden-tab check.

## 8. Later audits

- Final run, item 7: 16 states in 7 configurations, **0 of 112**. Screenshots for all 7 configurations are in `docs/screenshots/ux2/after/` (`0c0d5a1`).
- Close-out run: see `.kiro/overnight-report.md`, item 6.
- Final polish run, Part C: the audit's "pass" state had shown a failure since the starters got their small bug (D8). Once that was fixed, the PASS screen showed the level picker clipping "✓ passed" (D9). A new audit check measures select labels. 0 of 112 after both fixes.

## 9. Final GUI run (R17)

- **Watch demo report.** You reported that Watch demo went back to level 1, demoed it, then moved to level 2 and stopped. `scripts/e2e-demo-levels.js` checked levels 2 to 9 and seeds 42 and 150 in a fresh profile, sampling the selected level every 500 ms, plus Esc, Run instantly, APPLY and UNDO, a saved program and a level hash: every case stayed on its level. The report matches the code deployed before `d4d0443`, whose tour always loaded level 1 and then restored your own level.
- **Themes and cards.** Chapter accents were chosen by measured contrast (all 9.5:1 or better on the panel). The first screenshots showed two problems, which were fixed before committing. The banner separator lost its spaces, and amber bars in the Bumpers margin looked like the skid-mark swatch, so they became triangles.
- **Fit.** COMPONENTS made the left tools wrap to a second row. The page then scrolled by 25 px at 1366x768, so the editor's height formula gives up the 38 px of the new row (`100vh - 322px` became `100vh - 360px`).
- **Audit.** The first full audit after R17 found 23 of 126 states with issues. At 1920x1080 and 125% the header wrapped to two rows (the tagline hides below 1680 px now, instead of 1440 px), and the small card diagram tripped the minimum-size rule meant for the arena. After the fixes: **0 of 126**. Screenshots: `docs/screenshots/gui-final/`.
- **Browser checks.** `scripts/e2e-gui.js`: cards appear once, DISMISS, "learn more", COMPONENTS, Try this line, UNDO, blocked storage, Watch demo never marks a card seen, and a still pass burst under reduced motion.

## What found what

- **Bugs found by tests** (all during the main build, before any UX work):
  - nested empty `repeat` could hang (`67aaf50`);
  - a slipping wheel braked a robot driving forward (`dcce1fb`);
  - turns missed by up to 4 degrees (`dcce1fb`);
  - 7.05 printed as "7.0" (`f3702b7`).
  - In the UX work, tests found no app bugs. Test failures there were requirement changes, logged in `.kiro/ux-report.md`, or mistakes in my own wording that a new test caught before the commit.
- **Found by scripts:**
  - the audit findings in sections 1, 3 and 5;
  - the 13 walkthrough findings;
  - the 61 wrong patch counts;
  - seeds 107 and 132, where shortening the last command cannot make a failing starter.
- **Found by looking at screenshots:**
  - the JUMP TO row wrapping;
  - clipped list numbers;
  - a right panel taller than the window;
  - the seed controls wrapping onto a second header row;
  - colour reduction turning amber into red in the saved PNGs.
- **Found by agents:** the `ux-reviewer` findings in section 4, and the `spec-auditor` findings in section 6.
- Hooks: the two save hooks are in `.kiro/hooks/`. This document does not count hook runs.
