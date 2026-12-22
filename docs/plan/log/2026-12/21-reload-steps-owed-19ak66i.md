# 19ak-66i: a reload in the cloud no longer waits on four steps queued at once

Ships: 19ak-66i

In a cloud session a reload of the app took 50 to 59 s, long enough to stop the recording check
(`take.mjs`) at its 30 s reload. A reload waits for the GPU's queue to drain before the old page
can leave (Chromium's DetachImpl on the command buffer, 26.7 s in the trace), and on the cloud's
software GPU a Classic step costs about 4.5 s, so every frame that queued four steps at once held
the page about 18 s. The reload was not given longer: four places queued work for time in which
there was nothing to catch up, and each was fixed where it was.

- **The pour's mix lay** wrote and copied the whole plate for a drop that reaches a few cells; it
  now lays and seeds only the box the drop reaches (`src/gpu/fluid/mixBox.ts`, `addMix`,
  `seedFromMix(…, patch)`), checked against main cell for cell (largest difference 0).
- **The first frame** measured its interval from the clock's zero, so it was owed the whole page
  load; it is now owed nothing (`wallInterval`, `lastTimeRef` opens at NaN).
- **The frame after a plate is laid from nothing** was owed the lay itself (179 ms, ten steps,
  capped to four); it now owes none, and the step clock restarts. A plate opened on a carry is
  still owed its frames (`laidFresh`).
- **The frame after a governor move** read the governor's frame average, which a move restarts
  at 16.7 ms, as a GPU keeping up, and owed four steps however slow the frames had been. The cap
  now reads `paceMs`, the same average that a move does not restart and `carry` keeps.

The three frame decisions are plain functions in `src/engine/frame/stepsOwed.ts`, held by
`scripts/rungs-pace.mjs` in `npm run rungs` (11 new lines, each red on main's code). The ladder
replay in `rungs-120.mjs` reads `paceMs` as the loop now does, and all 214 lines pass.

Reloads measured in the cloud (two each): main 50.9/45.6 and 56.4/43.3 s; pour box alone 42/49 s;
with the first frame 35.9/33.2 s; with the fresh lay 15.7/17.2 s (plain), 19.5/22.1 s (after a
click); after a take and its stop, 38.4/25.7 s before `paceMs` and 19.4/22.0 s after.
`PW_WEBGPU=1 node scripts/take.mjs` in the cloud: 9/9 (it stopped at line 5 before).

## Found
- **19ak-66j** (S, Claude, open): on a Mac the same three frames were a stutter of up to four
  steps (the opening of every show, after every rung change); a first-frames and after-move read
  on a real GPU would say how large it was and confirm it is gone (needs/19ak-66i-mac-take.md).
- **19ak-66k** (XS, Claude, open): `npm run lint`'s linthypot says src/lib/lens.ts now has 0
  `Math.hypot` calls against 6 allowed; lower ALLOWED in scripts/linthypot.mjs.

## Notes
- **19ak-66i**: tried and not the cause: `framesAhead` at 2 alone, no later submits, a device
  destroyed on pagehide (no change), the take's video capture holding draws (R only stops the
  take here). Not a regression of 12-18 to 12-20 either: 046fef2 already reloaded in 43 s; the
  12-18 run that passed was lucky in where its frames fell.
