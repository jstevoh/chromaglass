# The Air's launch readings: the cold opening read, the warm-up reading still owed

Ships: none

One run on the Air (M4, 60 Hz), 2026-12-25, main at `49d68e22a` (PR 2262 not merged, so plain
main): `STARTUP_COLD=1 STARTUP_TIMELINE=1 npm run startup` under maclock, shader cache emptied
first. 8 of 10 parts passed.

- Classic's first step: **9.50 s** (13.5 to 15.5 s before 53-12d-4), after 5.86 s building 71
  pipelines ahead. The lean display was the slowest of them at 1.41 s.
- Part 3 passed: no pipeline built on a frame, in the opening or across all 32 looks.
- Part 4 passed: longest wait for a frame in the opening 1.75 s, before the first step.
- Part 5's parts that start when built: 12 kernels, in 32 looks, none listed as not started.
- Part 5 failed: six looks ask for pipelines they had not waited for. classic (`plate blit`),
  comet (`plate blit`, `stirSource:thin`, `hsLiftRelax:thin`, `stirFlow:thin`,
  `hsLiftSource:thin`), galaxy (the three `:thin` lift and stir kernels), cyberpunk
  (`plate/surfaceWrite`, `plate blit`), acid-trip (`plate blit`, `hsLiftSource:thin`,
  `hsLiftRelax:thin`), bass-drop (`plate blit`, the three). Five kernels were waited for and
  asked for by no look: `mixPour`, `mixFilm`, `upsampleDelta`, `marangoniFlux`, `filmAdvect`.
- Part 2 failed: "waited for 61 of the 73 the old way built on its frames". The 12 are the three
  slump and nine `surfaceHeight` kernels.
- Warm cache, across the 32 looks: longest frame gap around the first step 0.25 s
  (jellyfish-bloom), median 0.07 s.

Not read: how long after the first step the gated kernels started, the frame gap in the second
after levelling starts, the Lava Pop film, and all of 50e-5 (`npm run openingtime`). The Air's
free disk fell from 11 GB to under 4 GB during the session (swap, probably; not confirmed) and
the session stopped rather than fill it. Both needs stay open.

## Found
- **53-12d-4e** (S, open): `startup.mjs` part 2 is red on Metal because of its own rule. It holds
  every pipeline `?prepare=0` built on a frame to the list built before the show opens
  (`p.keys`), and the 12 kernels that start when built (53-12d-4) are no longer on that list by
  design. Count them as built behind, keeping the count for everything else; part 5's line
  already checks that each of them starts.

## Notes
- **53-12d-6b**: the late `:thin` lift and stir asks were read on the Air after a cold cache, on
  comet, galaxy, acid-trip and bass-drop.
- **53-12d-2**: `plate blit` was asked late on classic, comet, cyberpunk, acid-trip and
  bass-drop, and `plate/surfaceWrite` on cyberpunk.
- **50e-5**: `openingtime` opens `look=classic` only, so its cold and warm runs compare a whole
  cache, not the lean display alone. Read it with that limit.
