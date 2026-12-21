# The Stir bar and the Marangoni drop, filmed on the MacBook Pro

Ships: (no item; films for the owner's needs on 47f and 47g)

Both owner questions now have a before/after page (linked in docs/plan/needs/47f-stir-bar-owner.md
and 47g-marangoni-drop-owner.md), filmed on the MacBook Pro at 60 steps a second, Classic look,
a still dish, built at main ef7c36a. The Stir bar take holds a magenta stripe against the Finger
circled at the bar's rate and reach (2 turns a second, a 25 mm bar's tip), 8 s each. The
Marangoni takes lay an even blue disc straight into the solver and drop at the centre, Pool
Depth 0, 0.3 and 0.8 mm, 10 s each.

## Found

- **47g-9** (S, open): on an open dish (Thin Gap off, which 47g-8 says the layer assumes) the
  app's own pour never lays its surfactant film, so Pool Depth shows nothing from a milk or
  glycerine pour. `layPourFilm` is reached only through `gpu.pour`, which `fluidSimulation`
  calls only when `thinGap` is on (fluidSimulation.ts, the "On a thin gap every bottle's pour
  is volume" block). Filmed: `readLayer()` was still null 2 s after four milk pours at 0.3 and
  0.8 mm; the film used `pourOilSpread` at the centre instead, as `npm run marangonidrop` does.
  Fix: lay the pour film on the open dish too when Pool Depth is above 0 (no volume push), and
  extend `marangonidrop` with a line that pours through the app's path.

## Notes

- **47f**: the film agrees with `npm run stirflow` (bar 1.20x against the Finger's 1.36x in
  edge per colour): the Finger winds the stripe into a wide spiral with two cores, the bar
  draws it into an S round a smooth disc and does not spiral. Folding stays 47f-3.
- **47g**: with the check's film the layer reads as the physics says: a pale hole where the
  layer thins and a dark ring where it piles up, widening over the 10 s; at 0.8 mm the rim
  between them is crisp and white (the owner's 47g-2 question). At 0 nothing changes.
- **Filming**: `recordTake` starts the recorder several seconds after it is called (it waits
  for the flower and the palette), so a take that times its gesture from the call loses the
  first 6–7 s. The scratch films hooked `MediaRecorder.prototype.start` to time from the real
  start, and set `chromaglass-desk-intro` so the first-visit hint does not cover the plate.
- **reelreader** (0.4.1, `--liquid`): Finger motion median 3.84, flow 1.6 %w/s, carried 0.61;
  Stir bar 0.72, 0.4 %w/s, 0.43, half-turn symmetry 0.98. Depth 0 a still picture; depth 0.8
  spreading 0.070/s (up to 0.378), edges a thin line 3.4% wide. It names neither stir take a
  spiral (curl is a median over a mostly still plate) and names no ring: both are reelreader
  gaps, for its own repository.
