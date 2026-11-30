# UX redesign screenshots

`before/` is the UI at commit `09da587` (just before the redesign), in four window configurations: 1366x768 and 1920x1080 at 100% zoom, and 1366x768 at 125% and 150% zoom. `after/` is the current UI (final run, with Watch demo) in all seven audited configurations: 1280x720, 1366x768 and 1920x1080 at 100%, and 1366x768 and 1920x1080 at 125% and 150%.

Made with `node scripts/audit.js <folder>`. The images were reduced to 256-colour PNGs to keep the repository small. `audit-report.json` in each folder lists the automatic layout findings for all seven audit configurations: `{}` means none.

| File | State |
|---|---|
| boot.png | boot animation |
| ready.png | first screen |
| running.png | level 4 mid-run (TELEMETRY tab) |
| pass.png | level 1 passed |
| fail-stall.png, fail-slip.png, fail-timeout.png, fail-short.png | one per failure cause |
| fail-layout.png | level 7, layout B fails (bumper level) |
| coach.png | SUGGEST A FIX result with the dashed suggested path |
| export.png | export dialog |
| challenge.png | Challenge seed 150 with the hint open |
| commands-open.png (after) / help-open.png (before) | the commands list |
| marker.png (after only) | a clicked cause ringed on the map |
| bumper-ready.png (after only) | level 8 before a run |
| long-program.png | a 45-line program |
