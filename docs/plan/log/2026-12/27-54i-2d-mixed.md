# 54i-2d-mixed, 54i-2d-batch: phone patches land at their own moment

Ships: 54i-2d-mixed, 54i-2d-batch

What was wrong: `src/app/useRemote.ts` routed a phone's `patch` through `rideSetting` only when `inputDelay > 0` and every value was a finite number. A patch that mixed numbers with a toggle or pick, or a toggle by itself, waited in the 50 ms arrival-time `queuePatch` batch, and at `inputDelay === 0` even a plain fader waited in that batch.

What changed:

- `src/lib/ride.ts`: exported `rideDelay(d)` (still checking `clockIsFixed()` first and capping at `INPUT_DELAY_MAX_MS`), and updated `rideOfPatch(patch, _delay?)` to accept non-empty plain objects of finite numbers on any live clock including `inputDelay === 0` (still returning `null` on a fixed clock or when any value is not a finite number).
- `src/app/useRemote.ts`: in `case 'patch':`, numbers-only patches on a live clock go key by key to `rideSetting(k, v, handAt(message))`; non-ride patches with `delay > 0` are sanitised with `sanitizePatch` and held whole in a stamp-ordered `makeInputDelay` ring using `trustStamp(handAt(message), now)`, with one timer aimed at the oldest entry so two tiles sent 30 ms apart land 30 ms apart and turning `inputDelay` down lets held entries go at once. At `inputDelay === 0` or on a fixed clock, non-ride patches keep the 50 ms `queuePatch` batch.
- `scripts/checks.json`: removed `--owed=mixed,batch` from the `node scripts/phonepatch.mjs` run line.
- `scripts/inputstamp.mjs`: updated the `rideOfPatch` line for `inputDelay === 0` (verified failing on `main`'s `src/lib/ride.ts` first: `FAIL with no Input Delay a patch of numbers is still a ride (0, none, negative, not a number)`).
- `src/lib/README.show.md` and `src/app/README.md`: updated for the exported `rideDelay` helper and the updated `patch` routing.

## Notes
- **54i-2d-mixed**: in headless Chromium on the shared host, `setTimeout(r, 75)` itself coalesced to 89.6–223.3 ms (minimum 89.6 ms) and `setTimeout(r, 50)` to 53.9–165.4 ms even on an empty page, which made timer-based assertions in `phonepatch` miss on both `main` (`3 of 9 failed, 4 owed`, including `tile` at delay 0: `82 ms`, `133 ms`) and this branch (`5 of 13 failed`, while `delay 0` fader/pad/drag all passed at `5 ms`, `65 ms`, `0 ms`). Under uncoalesced Node timers, a harness running the real `src/app/useRemote.ts` and `src/lib/ride.ts` passed all scenarios (`80.3–81.4 ms` for delayed fader/pad/tile/toggle/pair, `5.0`/`65.0 ms` for delay 0 fader/pad, `0.0 ms` drag lag, `10.6/s` React rate, out-of-order stamp ordering, `inputDelay 80→0` release, sanitization, fixed-clock batching, already-late and unstamped patches, and 260-patch overflow).
- **54i-2d-batch**: `npm run phonepatch` runs in CI's `browser3` shard (Linux container).
