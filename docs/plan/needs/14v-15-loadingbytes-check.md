# 14v-15: check line owed for loading bytes and no-progress stall window
Need: check
Item: 14v-15
Waits: check line owed for loading line showing bytes received so far, staying on one line at 390 px, resetting the 8 s stall window while bytes arrive, extending to 24 s on slow navigator.connection, and showing the stale cached copy message after 8 s of no progress
Added: 2026-12-19

`14v-15` updates `Loading()` in `src/main.tsx` via `src/loadingProgress.ts`:
1. Displays `Loading · <n> B|kB|MB` (from Navigation + Resource Timing `transferSize || encodedBodySize || decodedBodySize`) on one line (`whitespace-nowrap`, `12px`) in both `[data-testid="app-loading-line"]` and pre-adopt `#cg-intro .cg-sub`.
2. Resets the 8 s stall timer (`STALL_TIMEOUT_MS = 8000`) whenever new bytes complete, rather than firing 8 s after mount.
3. Extends the stall window to 24 s (`SLOW_LINK_TIMEOUT_MS = 24000`) when `navigator.connection` reports `slow-2g`, `2g`, `3g`, `saveData`, `downlink < 1.5`, or `rtt >= 400`.

Scratch Playwright measurements (`node --experimental-strip-types scratch/measure-14v-15.mjs`, 10/10 passed) verified all three behaviours, and `scripts/intro.mjs` check 8 still passes on a stalled `App-*.js` request. A permanent check line (in `scripts/intro.mjs` or `scripts/loadtime.mjs`) is owed by Claude.
