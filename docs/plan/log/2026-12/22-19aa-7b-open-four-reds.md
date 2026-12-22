# 19aa-7b: audit fast-device opening hold (no code changed)

Ships: none

Audited `19aa-7b` against `origin/main` (`cbbc516a4`) and PRs `#661`, `#688`, `#878`, and `#916`. No source or check code changed.

The parent item `19aa-7` was struck through on 2026-11-22 by PR #916 (`19ak-21`), which deleted `startup` 1b's `"and it is moving for good no later than the old way was"` check line (`scripts/startup.mjs:1550-1555`); the 1b breakdown still prints as a note and is not judged. `npm run stillwait` (`11` timelines) and `npm run compilestop` (`13 of 13`) both pass on `main`, and neither tests or fails on a fast-device `introStill` wait overlapping Chromium's `~1 s` hold.

## Notes
- **19aa-7b**: **19aa-7b audit (2026-12-22, no code changed)**: blocked on no existing check (PR #916 / `19ak-21` deleted `startup` 1b's assertion, leaving only a printed breakdown) and no cold-cache Mac reading (`STARTUP_COLD=1` clears `com.apple.metal` outside this workspace, and `maclock` is held by `owner-mac`); Claude Code either closing `19aa-7b` with dropped `19aa-7` or taking a cold `npm run startup` reading and writing a check with a target number clears it.
