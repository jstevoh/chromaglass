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
