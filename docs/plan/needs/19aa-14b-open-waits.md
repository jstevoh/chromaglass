# 19aa-14b: shorten `open()` wait in `scripts/renders.mjs`
Need: check
Item: 19aa-14b
Run: `node scripts/renders.mjs`
Waits: Claude Code to update `open()` in `scripts/renders.mjs:388-400` so it waits for the plate to draw instead of waiting up to 30 s for 15 frames in 1 s
Added: 2026-12-22

1. **Check-only item (Claude Code lane):** `scripts/renders.mjs` is a registered check in `scripts/checks.json` (`browser2` shard line 4676, `"The sound's renders"`, and `fifth` shard line 7081, `"The sound's renders, with a plate"`). `AGENTS.md` and `docs/handoff.md` reserve editing or loosening checks to Claude Code.
2. **Current state on `origin/main` (`cbbc516a4`):** `open()` (`scripts/renders.mjs:182`, wait loop at lines `388-400`) loops up to 30 s checking `(await drawn()) - a >= 15` each second using `window.chromaglassDebug?.()?.riding?.frames ?? 0`. `heldOpen()` (`scripts/renders.mjs:424-432`, from `19aa-13`) already holds each window open past 3 s until `FRAMES_ASKED = 45` frames are drawn (up to `WINDOW_CAP_MS = 10_000`).
3. **What is needed:** Confirm how often `"never drew fifteen frames"` appears in Mac CI logs, then decide and apply the replacement wait condition in `open()` (waiting only for the plate to draw, with a check-skeptic control confirming a plate that never draws or is still opening is still caught) and list any changed wait threshold under `Check changes:`.
