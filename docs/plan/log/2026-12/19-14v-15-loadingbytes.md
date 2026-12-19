# 14v-15: loading line shows bytes received and only stalls on 8 s of no progress

Ships: 14v-15

`Loading` in `src/main.tsx` previously ran a fixed 8 s `setTimeout` before taking the intro down and showing "Still loading. A stale cached copy can do this." On a slow phone connection fetching the app's ~760 kB gzipped chunks, 8 s elapsed mid-download even while bytes were actively arriving.

Added `src/loadingProgress.ts` (`readBytesReceived`, `entryBytes`, `isSlowConnection`, `staleWaitMs`, `formatLoadingLine`, `getNetworkConnection`) and wired it into `Loading()` in `src/main.tsx`:
- Reads Resource Timing + Navigation Timing bytes received (`transferSize`, falling back to `encodedBodySize` / `decodedBodySize`), observes new `resource` entries via `PerformanceObserver` (with a 250 ms fallback poll), and formats `Loading · <n> B|kB|MB` on one line (`whitespace-nowrap`, `12px` monospace, `text-white/60`) in both `[data-testid="app-loading-line"]` and the pre-adopt `#cg-intro .cg-sub`.
- Resets the 8 s stall deadline whenever received bytes increase, instead of using a fixed 8 s timer from mount.
- Extends the stall window from 8 s to 24 s when `navigator.connection` reports a slow or data-saving link (`slow-2g`, `2g`, `3g`, `saveData`, `downlink < 1.5`, or `rtt >= 400`), updating the deadline on `change` events.

Measured with `scratch/measure-14v-15.mjs` (10/10 checks passed): on a 390x844 throttled phone load where chunks arrive past 8 s, the line climbs (`128 kB -> 176 kB -> 685 kB -> 765 kB`) on one line without wrapping (`wrap=false`) and without showing the stale message (`stale=false` through 11.8 s); a chunk arriving at 3.0 s resets the 8 s window so stale is false at 8.5 s and true with `Clear the cache and reload` at 12.0 s; and `navigator.connection` `3g` keeps `stale=false` past 9.5 s of no progress.

## Notes
- **14v-15**: check line owed for loading byte progress, 390 px single-line display, and no-progress / slow-link stall timer (`docs/plan/needs/14v-15-loadingbytes-check.md`).
