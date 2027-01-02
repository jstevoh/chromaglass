# Archive: 42. What Liquid Light Lab's tutorials and gear showed (asked 2026-11-07)

The closed items of [`docs/plan/42-liquid-light-lab.md`](../42-liquid-light-lab.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## Items

- ~~**42n-1**~~ **shipped 2026-12-14** (step 1 of 3; the owner started it ahead of the launch
  show): alcohol on the surface. Alcohol Bursts (`alcoholBurst`, 0..2, 1 real, 0 by default
  and on every look) lays a pour's ethanol in the ouzo's solvent field (any bottle with
  ethanol, Alcohol or Ouzo), where it lowers the tension as the measured ethanol–water table
  says (de Goede et al. 2018), drives the Marangoni flow beside the soap (the soap's speed and
  its named shortcut, 38c-1), and evaporates by Henry's law (Hcp 1.9) into the air's boundary
  layer: a still room's draught (0.1 m/s) gives a seventy-minute half-life on 2 mm of water, a
  firm Blow's jet (14 m/s) about ninety seconds. `src/lib/alcohol.ts`, `src/gpu/fluid/alcohol.ts`,
  `npm run alcohol` (6 lines: the law, the GPU's tension to a thousandth, rest within 3%, the
  Blow within a tenth, the burst, the default). Found with it:
- **42a-4** — **Shipped** 2026-12-22, #1998 (`docs/plan/log/2026-12/22-checks-curved-dish.md`). (S): the checks read the curved dish's own rest gap, and the oil as a volume, not a
  flat 2 mm gap and an area (shipped here).

- **42a-1** — **Shipped** 2026-12-22, #1872 (`docs/plan/log/2026-12/22-curved-dish.md`). (S): every look's default dish a shallow clock glass, 3 mm of liquid in the middle
  and 1 mm at the rim, each look's own curve on top (shipped here). Before/after films of it on
  the MacBook Pro wait in `docs/plan/needs/42a-1-mbp.md`.
  - 2026-12-22, #1998: its MacBook Pro film was made on 12-23 (needs file met and removed here).
- **42a-9** — **Shipped** 2026-12-23, #2050 (`docs/plan/log/2026-12/23-air-readings.md`). (S, open): on the curved dish a regrid's first step makes oil, +0.804% of the volume
  per cell (the share's area -0.088% through the step), flat -0.000%. oilkept's ask 5 reads it and
  is owed while it does. Why is not known yet: the new solver starts at the flat cover and lays the
  dome in its first step with its volume carry unprimed; read the beads and the share apart
  across that one step, then fix the regrid (start the gap at the dish's rest, or prime the carry)
  and take "lay" out of oilkept's --owed.
  - 2026-12-23, #2060: gridmove's "to 384 squared, no gap" line failed on the dome only (3.02 refreshes,   425.9 ms after the move) while both dishes showed the same 3-refresh hitch at 384 squared   settled: where the hitch landed, not the dish (the Mac's own 256 to 384 hold, 42a-9d).

- **42a-10** — **Shipped** 2026-12-23, #2060 (`docs/plan/log/2026-12/23-42a-10-standing-look-reds.md`). (S, shipped here): the standing look reds sorted by dish, curved against flat on the
  Air, and the two check faults (dropwindow, lavaround) that hid two of them.
- **42a-10e** — **Shipped** 2026-12-24, #2332 (`docs/plan/log/2026-12/24-59-37b-lamp-bottle.md`). (S, open): lavaround's controls no longer fail. With the lip open or the old
  guard back the lamp's oil reads 4373 at every reading, as the plain lamp does, so neither
  control changes what the lamp runs. Not found yet why: the lip's seal line and the old
  mixUpdate guard may no longer be what holds this lamp's oil after #2014's per-face share and
  #1977's pour move (a guess, unread). Each needs a control that makes the fault it guards
  against again, not a lower bar. The roundness line (0.615, tension
  off 0.516, bar 0.72) is a real red: read it flat to see whether it is the dome's
  (needs/42a-10e-lavaround-air.md).
  - 2026-12-24, #2332: answered on the MacBook Pro, not the Air; `needs/42a-10e-lavaround-air.md` is deleted. The roundness   was the clip's, not the dome's.
