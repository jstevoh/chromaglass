# Which of the standing look reds are the curved dish's

Ships: 42a-10

Night brief B (12-23) listed the oil and ferro half of main's standing Mac reds after the dish
curved (42a-1, #1872). Each named check was read on the Air (Metal, one maclock job each) twice
at one commit: as main lays it (plateCurve 0.5) and with the solver held flat
(`plateCurve: 0` in `FluidSolver.step`, a scratch build only). A line red curved and green flat
is the dome's; a line red on both, or the same on both, is not, and was not bisected to the dish.

| check | curved | flat | whose |
|---|---|---|---|
| filmrate (Classic pace at half step rate) | 2.81x, bar 2.4 FAIL | 2.25x ok | the dome (42a-5, 53-3k) |
| pools (Velvet) | 82.5 / 94.5 / 49.5%, bar 85 FAIL | 94.5 / 96.1 / 91.0 ok | the dome (42a-5) |
| neonmix (Cyberpunk Neon) | held dye 99 to 85%, hue 28.6 to 19.2 deg FAIL | 99 to 89, 28.4 to 25.8 ok | the dome (42a-5) |
| classicdish (Classic 1960s dish) | 4 FAIL | 3 FAIL | water mottle the dome's, the rest not (42a-10a, 42a-10b) |
| gridmove | 13/15 | 14/15 | not the dish (42a-9d, the Mac's own hold) |
| stircount | same numbers | same numbers | not the dish (47z-2c) |
| fingers --owed=far | 0/29/18/3 both | same | not the dish (9p, phaseMu) |
| pressfacets (Lava Pop hand press) | bowl 0.00e+0, creases 0.00 FAIL | FAIL 3 of 4 cases | not the dish (42a-10c) |
| thick | riding 0.82 FAIL | riding 1.03 FAIL | not the dish (42a-10d) |
| dropwindow | threw | threw | check fault, fixed here |
| lavaround (Lava Lamp wax) | threw | threw | check fault, fixed here |

Two check faults fixed, both from #1977 (38c-1), which moved code the checks read by text:

- `scripts/dropwindow.mjs` looked for the pour guard in the wrong file; #1977 moved it to
  `src/sim/pourLay.ts`. Cloud: 13/13 (main 12/13, the guard line threw).
- `scripts/lavaround.mjs`'s guard control swapped `let g = vec2f(-8.0, 8.0);` and asked for it once;
  #1977 gave `mixPhase` its own copy and a comment quotes it, so it found 3 of 1 and the check
  threw before the lamp was laid (red since deploy 2055). It now names each live guard by the line
  under it (1 of 1 each). Its lip-open control's line also moved to f32 with #2014 and is
  re-pointed. Read on the Air at 7cb9f76 (curved): it now builds and measures, 2 of 5. The lamp
  keeps its oil (4373 laid, worst 0.000%), no GPU errors; but both controls read lost -0.00% and
  fell -0.00% (bars 2% and 0.3%), and the wax holds round reads 0.615 against 0.72 (42a-10e).

No source changed. Owned elsewhere and not touched: ferrokick (42a-8), classichand asks 2 and 7
(42a-5, 42a-7), droplaw (58-3a), spikes (one run red, likely flaky).

## Found

- **42a-10** (S, shipped here): the standing look reds sorted by dish, curved against flat on the
  Air, and the two check faults (dropwindow, lavaround) that hid two of them.
- **42a-10e** (S, open): lavaround's controls no longer fail. With the lip open or the old
  guard back the lamp's oil reads 4373 at every reading, as the plain lamp does, so neither
  control changes what the lamp runs. Not found yet why: the lip's seal line and the old
  mixUpdate guard may no longer be what holds this lamp's oil after #2014's per-face share and
  #1977's pour move (a guess, unread). Each needs a control that makes the fault it guards
  against again, not a lower bar. The roundness line (0.615, tension
  off 0.516, bar 0.72) is a real red: read it flat to see whether it is the dome's
  (needs/42a-10e-lavaround-air.md).
- **42a-10a** (S, open): classicdish's water mottle reads 13.35 of spread on the dome against 1.71
  flat. Most likely the dome's own depth shading (a thicker middle reads darker), which is a
  check input under the owner's 12-22 rule (42a-4): judge against the still dish's own shading,
  bar kept. Not yet proven: read the still dish's mottle on the dome first.
- **42a-10b** (S, open): classicdish's cells apart (102/133, 115/134, bar 120), cell sizes
  (29.3%, 23.5%) and drops held (11/18, 12/16, bar 75%) are red on the flat dish too, so the dish
  is not their cause; on the dome they read worse still (78/133, 0/18). Find the flat cause first.
- **42a-10c** (S, open): pressfacets reads bowl 0.00e+0 and creases 0.00 on the dome and fails 3
  of 4 cases flat: a zero is more like a reading that no longer reaches its field than a weak
  press. Check the probe before the physics.
- **42a-10d** (S, open): thick's riding line 0.82 curved, 1.03 flat, both red; a timing line on a
  busy Mac, read again on a quiet one before blaming either.

## Notes

- **42a-5**: pools, neonmix, filmrate and classicdish's drops are all red on the dome and green
  (or less red) flat, so they wait on the same question as classichand's ask 2. For the owner's
  call, the real speed: a non-wetting drop in a gap h(r) has a meniscus pressure about 2 sigma/h,
  so across a drop of length L the jump is 2 sigma (dh/dr) L / h^2 and Darcy's law gives
  u = sigma (dh/dr) / (6 mu), mu the more viscous liquid, independent of the drop's size (the
  bulk-viscous regime of Reyssat, JFM 748, 2014; far from the tip contact lines slow it below
  this). With 2 mm of depth change across the dish's radius, that is mm/s for a light mineral
  oil and cm/s for water-thin oils. Read the solver's drift as a speed against this before
  either the look or a bar moves.
- **53-3k**: filmrate's 2.81x on the dome against 2.25x flat fits the capillary step's width
  growing with the step (the dome's pull rides the capillary step too). 53-3k-1 would settle both.
- **42a-7**: pools and neonmix now read on the Air: red on the dome, green flat, so both are
  42a-5's look change, never a bar to loosen.
- **42a-9**: gridmove's "to 384 squared, no gap" line failed on the dome only (3.02 refreshes,
  425.9 ms after the move) while both dishes showed the same 3-refresh hitch at 384 squared
  settled: where the hitch landed, not the dish (the Mac's own 256 to 384 hold, 42a-9d).
