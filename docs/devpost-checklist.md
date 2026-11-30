# Devpost submission checklist

Each field with its exact value, or a `[YOU: ...]` placeholder for what only you can fill in. Check every line before you submit.

| Field | Value |
|---|---|
| Project name | Logo for Robots |
| Category | Resurrection |
| Best Student Project (Resurrection) | [YOU: are you eligible? If so: school or program, level of study, expected graduation, and any proof Devpost asks for] |
| Elevator pitch | Revive Logo, the 1960s turtle language, to learn why real robots are not perfect turtles: motors stall, batteries sag, wheels slip on ice. [YOU: edit to taste] |
| Live URL | https://pa-101.github.io/logo-for-robots/ [YOU: open it once after the final push to `main` and check that it shows the current version] |
| Repository URL | https://github.com/PA-101/logo-for-robots [YOU: make sure it is public, the `.kiro` folder is visible, and the submitted branch is merged into `main`] |
| Open source license | MIT (`LICENSE`) |
| Demo video | [YOU: public YouTube link, under 3 minutes. Script: `docs/video-script.md`] |
| Kiro write-up (how Kiro was used) | [YOU: final text, based on `docs/kiro-writeup-draft.md`] |
| Blog post URL | [YOU: your published post. Facts to use: `docs/blog-notes.md`] |
| Social post URL | [YOU: link to your post. It must start with #KiroweenHackathon26] |
| Description | [YOU: final text, based on `docs/devpost-description-draft.md`] |
| Built with | JavaScript, HTML, CSS, Node.js (tests only), Kiro IDE, MCP [YOU: add or remove tags] |
| Screenshots | `docs/screenshots/ux2/after/1366x768@100/` (ready, fail-slip, coach, fail-layout, challenge) [YOU: pick 3 to 5] |
| Pre-existing code disclosure | [YOU: confirm none beyond standard development resources] |
| Team members | [YOU: your name and any teammates' Devpost accounts] |
| Kiro usage evidence in the repo | `.kiro/specs/logo-robots/`, `.kiro/steering/`, `.kiro/hooks/` (2 hooks), `.kiro/agents/` (2 agents), `.kiro/settings/mcp.json`, `docs/mcp-proof.md` |
| Hook screenshots | [YOU: add screenshots of the IDE chat showing "hooks triggered" to `docs/screenshots/hooks/`] |

## Before submitting

- [ ] `node scripts/verify-submission.js` prints no FAIL.
- [ ] `node --test tests/` passes.
- [ ] The live URL loads, and Watch demo plays.
- [ ] The video is public and under 3 minutes.
- [ ] Every `[YOU: ...]` above is filled in.
