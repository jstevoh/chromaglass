# 19aa-14b: `open()` waits up to 30 s for one second of fifteen frames (audit, no code changed)

Ships: none

**19aa-14b audit (2026-12-22, no code changed)**: blocked on the repo rule that Antigravity never writes, loosens or edits checks (`AGENTS.md`, `docs/handoff.md`). `19aa-14b` changes only `open()` in `scripts/renders.mjs:388-400`, which is a registered check in `scripts/checks.json` (`browser2` line 4676 and `fifth` line 7081). Claude Code updating `open()` to wait only for the plate to draw (after counting how often `"never drew fifteen frames"` appears in Mac logs) clears `19aa-14b`.

## Found
(none)

## Notes
- **19aa-14b**: Checked against `origin/main` (`cbbc516a4`) and PR history: `19aa-14b` has not shipped; the only PR matching it is `#674`, which shipped `19aa-14` and `19aa-15` and recorded `19aa-14b` as found along the way.
  - `scripts/renders.mjs:388-400` loops up to 30 times waiting 1000 ms each until `(await drawn()) - a >= 15` (`window.chromaglassDebug?.()?.riding?.frames ?? 0`), logging `"never drew fifteen frames"` when `!up`.
  - `scripts/renders.mjs:424-432` already has `heldOpen(page, a, b)` from `19aa-13` (`FRAMES_ASKED = 45`, `WINDOW_CAP_MS = 10_000`), which holds each measurement window open until both frame counters advance by 45 frames or the cap elapses.
  - Tracked in `docs/plan/needs/19aa-14b-open-waits.md`. `scripts/renders.mjs` was not run in this worktree because it has no `node_modules/` and `node scripts/maclock.mjs status` reported `deploy: held by owner-mac (began 1056s ago)`.
