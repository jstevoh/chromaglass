# 14v-15: loading line shows bytes received and only stalls on 8 s of no progress

Ships: 14v-15

`Loading` in `src/main.tsx` previously ran a fixed 8 s `setTimeout` before taking the intro down and showing "Still loading. A stale cached copy can do this." On a slow phone connection fetching the app's ~760 kB gzipped chunks, 8 s elapsed mid-download even while bytes were actively arriving.

Added `src/loadingProgress.ts` (`readBytesReceived`, `entryBytes`, `isSlowConnection`, `staleWaitMs`, `formatLoadingLine`, `getNetworkConnection`) and wired it into `Loading()` in `src/main.tsx`:
- Reads Resource Timing + Navigation Timing bytes received (`transferSize`, falling back to `encodedBodySize` / `decodedBodySize`), observes new `resource` entries via `PerformanceObserver` (with a 250 ms fallback poll), and formats `Loading · <n> B|kB|MB` on one line (`whitespace-nowrap`, `12px` monospace, `text-white/60`) in both `[data-testid="app-loading-line"]` and the pre-adopt `#cg-intro .cg-sub`.
- Resets the 8 s stall deadline whenever received bytes increase, instead of using a fixed 8 s timer from mount.
- Extends the stall window from 8 s to 24 s when `navigator.connection` classes the link as `slow-2g`, `2g` or `3g`, or asks to save data, updating the deadline on `change` events. (The first cut also counted `downlink < 1.5` or `rtt >= 400` as slow; see Found.)

Measured with `scratch/measure-14v-15.mjs` (10/10 checks passed): on a 390x844 throttled phone load where chunks arrive past 8 s, the line climbs (`128 kB -> 176 kB -> 685 kB -> 765 kB`) on one line without wrapping (`wrap=false`) and without showing the stale message (`stale=false` through 11.8 s); a chunk arriving at 3.0 s resets the 8 s window so stale is false at 8.5 s and true with `Clear the cache and reload` at 12.0 s; and `navigator.connection` `3g` keeps `stale=false` past 9.5 s of no progress.

Landed by Claude as a re-carry of the Antigravity PR (lands #1784), with three changes:
- `isSlowConnection` trusts `effectiveType` and `saveData` only.
- The intro's line is written in a layout effect, so it and Loading's line never show different counts for a frame.
- `scripts/intro.mjs` gains checks 8b and 8c: a 390x844 phone whose `App-*.js` never arrives, with the intro's name picture answered 4 s late and `navigator.connection` pinned by an init script, read every 250 ms. 8b (4g, 1.0 Mb/s): every read's line is `Loading · <n> B|kB|MB` inside the screen, the intro's line is there and the same, and the way out comes 8.24 s after the last byte, 12.3 s in. 8c (3g): 24.22 s after the last byte. `npm run intro` 16/16; against the first cut, 8 and 8b are red (14/16).

## Found
- **14v-15**: the downlink and rtt clauses called headless Chromium's local link slow (it reports `4g` with a downlink guess of 1.3 to 1.5 Mb/s), so a desk on a `4g` link waited 24 s and intro check 8 never saw the way out in 20 s. Chromium's downlink is a coarse rounded guess; `effectiveType` already folds rtt and downlink into its class, so it is the one to trust.
- **14v-15**: the intro's line was written in a plain effect, after the paint, so the first read showed "991 kB" in the intro over "2.9 MB" under it.

## Notes
- **14v-15**: every behaviour the first cut's needs file listed (bytes line, one row at 390 px, stall window reset by a late byte, 24 s on 3g) is now an intro check line (8b, 8c), so no needs file is left.
