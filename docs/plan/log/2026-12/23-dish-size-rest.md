# 58-2b: the rest of the fixed 0.2 m dish reads the solver's dish

Ships: 58-2b

58-2 (PR 1959) gave the solver a dish size of its own (`opts.dishMetres`, 5 mm to 1 m, `S.dish`
in the kernels), but many places beside the kernels still took the dish as 0.2 m at compile
time, so a 25 mm Macro solver (58-3) would have run its films, its spikes, its bubbles and its
hands at the plate's scale. Each now reads the dish its solver was built with. What is a length
in metres stays one (the ferrofluid's capillary length 1.2732 mm, now `FERRO_LC_METRES`; the
gap; surface tension); what was written in plate units at 0.2 m becomes a function of the dish:

- the oil's open-film tension (`oilTensionOf`, as plate³), the spike pitch (`spikePitchOf`) and
  the labyrinth's period (`mazePeriodOf(field, plate)`);
- the standing film's cell, the surface-height read, the Faraday plate and its glow, the
  Faraday caustic's hold and the ferrofluid drop's solve, which reach the plate through the
  solver's `fields` (the plate holds no solver);
- the bubble field (its own slot in the worker's params, so the dish rounds exactly), the
  beads, and the remote hands (a 25 mm bar stays 25 mm).

At the 200 mm default every branch returns the old constant itself or exact algebra of it, so
today's look does not change. `npm run dishsize` 7/7 → 12/12: oil 5.0252e-4 at 0.2 m (the old
value exactly) and ×512.00 at 25 mm; lc 1.2732 mm; spike pitch 0.04 → 0.32 plate (×8);
labyrinth 0.041680 → 0.333442 (×8, the old formula written out from mazeBond at 0.2 m).

## Found
- **58-2d** The plate's display shaders still bake the dish: glint, satellites, the
  caustic's CausticParams, plateSurface (FERRO_LC_M, DISH_M, SURF_DISH_M), plateLamp, phaseChem,
  ringLight and lampField's STAGE_METRES. They want one Plate uniform fed from
  `fields[0].dishMetres`, which this PR already carries. On the way: `FARADAY_PLATE` in
  wgsl/plateFaraday.ts and `FILM_TOP` in wgsl/standing.ts are never read, and can go with it.

## Notes
- **58-2** The glass itself stays 0.2 m on purpose (cover, rock, slosh, turntable, lens frame,
  the solid hand); it is the rig, not the solver's field.
- **58-2c** The kernel-level check of `S.dish` stays open.
- **58-3** What a drop's "amount" means in a 25 mm dish (a pipette's volume, or the same share
  of the plate) is a design choice; `dropImpact.ts` keeps the plate's share for now. The
  standing film's patch in cells and `MAGNET_RADIUS` (plate units) are left as they are until
  Macro shows what it needs.
