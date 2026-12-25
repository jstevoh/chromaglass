# 50c-2q: the dye probe reads a live plate in real time, or says it did not

Ships: 50c-2q

The probe's plate stepped 1.13 to 1.51 times a second on the Air with the engine in its worker,
where another harness's worker drew 60 frames a second. The worker, the probe's hooks and its grid
of 768 were the suspects. On the Air, one thing changed at a time, 20 s an arm:

| engine | grid | frames a second | steps a second | solver step on the GPU |
|---|---|---|---|---|
| worker | 768 | 4.3 | 2.9 falling to 2.3 | 341 ms |
| page | 768 | 2.6 | 2.7 falling to 2.2 | 403 ms |
| worker | 512 | 15.5 to 20.3 | 8 to 11 | 47 to 68 ms |
| worker | 448 | 27.8 | 16 | 40.6 ms |
| worker | 384 | 59.6 | 30 | 5.9 ms |
| worker | 256 | 58.9 | 60 | 7.2 ms |

It is the grid. The page is no faster than the worker, the plate was that slow before the hooks went
in, and a coarser picture (dpr 0.25), the middle GPU class and the classic look left it there. The
`simMs` that read 0.6 to 1.8 ms was the time to write the commands down, not the GPU's time to do them.

768 is right for a render, which steps the plate once for each frame of film and waits for it. A live
plate moves by the clock on the wall, so on 768 a minute of readings was about three seconds of
liquid. `--mode=live` now asks for 384, the grid the app's own governor settles on on that machine;
`--sim=` still asks for any other, and a render is unchanged.

Before and after on the Air, `--mode=live`, 60 s, four readings each, steps a second:

| engine | grid 768 (before) | grid 384 (after) |
|---|---|---|
| worker | 1.87, 1.82, 1.66, 1.23 | 30.83, 29.85, 29.84, 30.16 |
| page | 1.98, 1.78, 2.20, 1.39 | 33.76, 29.97, 29.26, 28.08 |

The finished code, on the Air again, every reading at the thirty steps a second the engine was asked for:

| run | seconds | pace of each reading | said at the end |
|---|---|---|---|
| worker, 384 | 60 | 1.02, 0.995, 1.005, 0.995 | 0.995, not slow |
| worker, `--sim=768` | 60 | 0.077, 0.039, 0.043, 0.04 | 0.04, slow |
| worker, 384, machine busy | 120 | 1.056, 0.995, 0.993, 0.754, 0.952, 0.753, 0.789 | 0.871, not slow |
| page, 384, machine busy | 120 | 0.966, 0.963, 0.932, 0.515, 0.969, 0.905, 0.975 | 0.948, not slow |

The two long runs were made one commit earlier, with the same grid and pace, while other work had the
machine's load between 10 and 21; the dips are most likely that, and a dip shows in its own reading.

Each live reading now carries its `pace`, the steps made over the steps asked for, and the run ends
with `slow` true, false, or null when that is not known: when half the readings were lost, when the
engine ran in lockstep (`PW_WEBGPU=1`, where any plate reads real time), or when the plate read was on
another grid than the one asked for. `npm run probepace` holds the rule and the probe's use of it, 35
lines; a review planted 21 faults in the first version and 19 stayed green, so it was rewritten, and the
14 planted in this one all go red.

## Found
- **50c-2r** (S, open): the solver falls off a cliff between a grid of 384 and one of 448 on the Air:
  1.36 times the cells, 7 times the GPU time a step (5.9 to 40.6 ms), with the Courant number going
  from 3.9 to 22. A likely reading, not measured: a late frame makes the solver take a longer step, the
  longer step costs more to carry the liquid through, and the next frame is later still. It matters
  wherever a machine is asked for a grid just past what it holds. Measure it with the step length pinned.

## Notes
- **50c-2d**: the last of its Mac readings is in, so its needs file is gone. `dyeprobe -- --worker
  --mode=live --seconds=120` on the Air ran through with no "never beat steadily" line, and every
  reading carried `dye`, `ledger` and `dials`. A live run makes a contact sheet, not `film.mp4`, so
  the missing film noted in the earlier readings was never a fault. `bottles --worker` was already 45
  of 45; the reds `bubbles --worker` still shows are the page path's own (46j-4b), not the worker's.
- **50c-2e**: read already, `crash --worker` 42 of 42 with a painted screenshot, on both Macs.
