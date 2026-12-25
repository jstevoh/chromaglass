# Map the Mac tap's host stamp to the AudioContext clock (54i-16b)

Ships: 54i-16b

With 54i-13a (#2042) stamping every `system-audio-pcm` packet with `{ host, wall }`, the page can
know when a sound actually happened instead of when its packet arrived through the gather buffer
and main-thread IPC. `src/lib/tapClock.ts` handles the reverse lookup (context time -> wall time)
for the ear's lines after buffers are scheduled; 54i-16 needs the forward map (host ns ->
AudioContext s) so the song follower and cue triggers can later read the sound's own clock.

Added `src/lib/tapTime.ts`:
- `makeTapTime(options?)` feeds `(stamp, arrivalMs, outputTs)` pairs and exposes
  `contextTimeOf(hostNs)`, `fit()` and `reset()`.
- Holds the initial `hostToWallMs = stamp.wall - stamp.host / 1e6` anchor so `SystemSound.swift`'s
  minute `Date()` refit does not step derived context times against the monotonic host clock; falls
  back to the lower envelope of `arrivalMs - host / 1e6` when `stamp.wall` is null.
- Fits `ctx.getOutputTimestamp()` `(performanceTime + timeOrigin, contextTime)` on a 10 s sliding
  window refit every 1 s: OLS estimates the skew slope (clamped to ±1%, held at 1:1 while the span
  is under 4 s so early read noise cannot tilt it) and the lower envelope `min(wall - slope * ctx)`
  anchors the intercept so 0 to 2 ms read delay does not bias context times late.
- Detects sharp offset steps (adjacent residual jump past 2.5 ms) and smooth skew changes against
  the earlier part of the window, dropping pre-step history so derived times recover within 2 s.
- Bound per `AudioContext` via `bindTapTime` / `tapTimeOf` in a `WeakMap`, matching `tapClock.ts`.

Wired into `src/lib/systemTap.ts` only as the `tapTimeOf` re-export and feeding inside the
`nativeTap` callback; no song follower or cue trigger reads it yet.

Added `scripts/taptime.mjs` (`npm run taptime`): 60 s at 21.33 ms packet spacing, 0 to 40 ms
arrival jitter, 0 to 2 ms `getOutputTimestamp` noise, ±50 ppm clock skew, 21.33 ms gather delay
control, minute `stamp.wall` jump, `+50 -> -250 ppm` skew rate step, `+5 ms` context offset step,
null `stamp.wall` fallback, and WeakMap/guard/reset checks.

No phone version: the system tap is Mac-app-only and no control changed. No Swift or `mac/` edits.

## Found
- **54i-16b** (S, Antigravity, shipped): Pure host-to-AudioContext mapper (`src/lib/tapTime.ts`),
  exported `tapTimeOf` on `src/lib/systemTap.ts`, and node harness `npm run taptime`.
- **54i-16b-mac** (S, Claude Mac, open): MacBook Pro click-track reading waiting in
  `docs/plan/needs/54i-16b-taptime-mac.md`.

## Notes
- **54i-16b**: Follow-on step (not this PR): wiring the song follower and cue triggers (8e, 17-series) to read
  `tapTimeOf(ctx)?.contextTimeOf(stamp.host)`.
- **54i-16b**: `src/lib/tapTime.ts` uses a type-only import of `PcmStamp` from `src/lib/systemTap.ts` so there
  is no runtime cycle and `PcmStamp` is not forked.
