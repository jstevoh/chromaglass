# 45a-15: lamp visibility bar under moiré ink (audit, no code changed)

Ships: none

**45a-15 audit (2026-12-22, no code changed)**: blocked on two walls — a check that does not exist yet (Antigravity never writes or edits checks, `AGENTS.md` / `docs/handoff.md`), and the human-judged visual bar the item itself requires ("a bar someone looked at (a picture judged, as lampjudge's 6% was), not one read off a look that happened to pass"). Also, the open question on why Star, Waves and Groove report `0.64–0.68` at `lampGround = 0` vs `0.22–0.26` on the lamp could not be tested on the real plate shader during this run because `scripts/chromium.mjs` waited on the active deploy shard on `owner-mac` (`run 51014296609`, `show` and `tools` in progress, `plate` queued).

## Found
(none)

## Notes
- **45a-15**: Checked on `origin/main` (`9d19e4d03`) and PR history (#820 opened the item and added the sheet division to `scripts/lampzero.mjs`; #676, #691, #731 shipped the pack and looks; no open PR touches `45a-15`).
  - `src/gpu/wgsl/plateMoire.ts` does not read `U.lampGround`; `moireSheets` depends only on `uv`, `normal0`, `U.moire*`, `U.macroOn`, `U.resolution`, and `U.rotation0`.
  - Pure-JS evaluation of `moireSheets` at `S = 192` (matching `scripts/lampzero.mjs`) gives mean transmissions in `0.213–0.377` for all seven shipped moiré looks: `moire-star` `0.219` (`0.220` in `POOLS`, `0.219` outside), `moire-waves` `0.252` (`0.298` / `0.232`), `moire-ripple` `0.237` (`0.219` / `0.245`), `moire-garden` `0.334` (`0.341` / `0.332`), `moire-press` `0.230` (`0.201` / `0.242`), `moire-groove` `0.213` (`0.227` / `0.208`), `moire-tunnel` `0.377` (`0.371` / `0.380`).
  - A `Math.fround` (`f32`) sweep of `moireBox(u, d, 0.5)` for `d` in `[0.001, 0.99]` found no `d` whose mean over `u` in `[0, 1]` differed from `0.5` by more than `0.02`.
  - At `moireAmount = 1`, `c = 0.5`, `MOIRE_INK = 0.02`, and `MOIRE_FILM = 0.92`, even perfectly aligned sheets pass at most `(0.5 * 1 + 0.5 * 0.02 * 0.02) * 0.92 * 0.92 = 0.423` on average. So the `0.64–0.68` ratio at `lampGround = 0` on Star, Waves and Groove cannot come from `plateMoire.ts` drawing those sheet designs differently on black; confirming what does produce it requires running the real shader when `owner-mac` is free (or in cloud CI).
  - Tracked in `docs/plan/needs/45a-15-ink-lamp-bar.md` (`Need: owner`) and `docs/plan/needs/45a-15-ink-lamp-check.md` (`Need: check`). No `docs/guide.md` sentence or shader change was written because the shader-side cause is not yet verified.
