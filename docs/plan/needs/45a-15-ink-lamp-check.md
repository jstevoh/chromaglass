# 45a-15: check for lamp visibility under ink and SwiftShader read of 0.64-0.68
Need: check
Item: 45a-15
Run: `npm run lampzero`
Waits: Claude Code to add the dedicated "lamp can be seen under the ink" line (once `45a-15-ink-lamp-bar` sets the judged bar) and to isolate on the real plate shader why Star, Waves and Groove read `0.64–0.68` at `lampGround = 0` vs `0.22–0.26` on the lamp
Added: 2026-12-22

1. **Missing check (Claude Code lane):** `45a-15` asks for a new check line in `scripts/lampzero.mjs` (or a sibling check) enforcing a human-judged minimum lamp visibility under moiré ink; Antigravity does not write or edit checks (`AGENTS.md`, `docs/handoff.md`).
2. **Open shader question from `45a-15`:** `src/gpu/wgsl/plateMoire.ts` does not read `U.lampGround`. Pure-JS evaluation of `moireSheets` at `S = 192` gives `0.213–0.377` for all seven looks (`moire-star` `0.219`, `moire-waves` `0.252`, `moire-groove` `0.213`, `moire-ripple` `0.237`, `moire-garden` `0.334`, `moire-press` `0.230`, `moire-tunnel` `0.377`), and two `c = 0.5` sheets at `moireAmount = 1` have a maximum aligned mean of `0.423`. Running `openLab({ software: true })` to inspect `litOf(a)` vs `litOf(bare[0])` (and swapping sheets between `moire-star` and `moire-ripple` at `lampGround: 0`) was blocked in this run because `scripts/chromium.mjs` waited on deploy run `51014296609` on `owner-mac`. Once measured, either add the sentence to `docs/guide.md` if intended or fix the cause if not.
