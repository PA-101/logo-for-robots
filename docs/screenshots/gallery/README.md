# Gallery (Devpost images)

1920x1080 at 100% zoom, taken by `scripts/gallery.js`. Each image comes from a fresh browser profile with empty storage, so no image shows a "passed" mark from another run. The "New: ..." banners are dismissed on images 1 to 5; image 6 shows the card itself.

1. `1-ice-slip.png`: Level 4 at full power. The wheels slip on the ice; DIAGNOSIS shows the force they asked for (4.48 N) against the grip limit (0.78 N), and a ring marks the first slip on the map.
2. `2-coach-fix.png`: The Auto-Fix Coach on the level 4 starter: a one-line diff (`forward 225` to `forward 450`) and the dashed suggested path on the map.
3. `3-bumper-layouts.png`: Level 7 with a measured distance: the chips read `A PASS  B FAIL  C FAIL`, because the robot cannot know how long the corridor is.
4. `4-challenge-150.png`: Challenge 150, a generated level with 10 turns and 2 icy patches, described from the map, with the hint open and the violet Challenge theme.
5. `5-pass-next-level.png`: A pass on level 1: the RESULT panel with the Next level button, the burst inside the goal, "✓ passed" in the picker and "Levels passed 1/9" in the header.
6. `6-component-card.png`: The component card for ice patches, opened from "New: Ice patches - learn more" on level 4: one sentence, a diagram drawn on a canvas, and "Try this line".
