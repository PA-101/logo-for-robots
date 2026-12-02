# Final GUI run: before and after (R17)

Taken by `scripts/audit.js` at 1366x768 and 1920x1080, 100% zoom, in one browser profile per audit run.

- `before/`: tag `before-gui-final` (`7827197`), from a git worktree.
- `after/`: the R17 code. It adds the chapter accent (borders, level title, RESULT heading, arena frame), the header badge and "Levels passed N/9", COMPONENTS beside COMMANDS, the margin pattern outside the maze, the shell glow and the speed-shaded trail. `after/` also has two new states: `intro-banner` (level 4, "New: Ice patches") and `components` (the card dialog).

The same states in both folders: `ready`, `pass`, `fail-slip`, `fail-layout`, `challenge`, `coach`, `bumper-ready`.

Audit results: before, 0 of 112 states with issues. After, 0 of 126 (14 more states, and new checks for the margin pattern and for page scroll at 1366x768). The first after-run found real problems at 1920x1080 and 125% zoom (the header wrapped and the page scrolled), and they were fixed before these screenshots were taken.

Some audit states show a "✓ passed" mark or no banner because the audit runs every state in one browser profile. The gallery in `docs/screenshots/gallery/` uses a fresh profile for each image.
