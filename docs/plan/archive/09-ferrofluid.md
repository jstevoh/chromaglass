# Archive: 9. Ferrofluid after the references

The closed items of [`docs/plan/09-ferrofluid.md`](../09-ferrofluid.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- **9b. Maze detail**, shipped in #167: Maze Detail (0 to 1) divides `MAZE_PERIOD` by up to three, Ferro Maze at 0.5 (`npm run maze`). Whether it now matches the reference is for the Mac. Story in `docs/plan-shipped.md` §9b (moved 2026-10-29, 19m-2).
- **9w. Carry the ferrofluid across a new solver** (**shipped**): the old solver copies the ferrofluid, the mix and the reactions on the GPU before it goes (`handOver`/`takeOver` in `gpu/fluid.ts`; `npm run regrid`, `npm run magnet` check 8 on the Mac). Not carried: Oil Bodies' share of the dye, the glass's press, the particles, and 20b's clear film (#259; to be carried the same way). Not checked anywhere yet: that the app keeps the carry until the new solver's first readback, so an out-of-memory retry after a climb gets it, and that after a lost device the app's next solver refuses the old carry and lays the look's ferrofluid as before (the lab checks only a second device's refusal). Story in `docs/plan-shipped.md` §9w (moved 2026-10-29, 19m-2).
- ~~**9ae. The ferrofluid rounds at the step rate, not in seconds**~~ **shipped** (#932,
  `npm run ferrorest` 6/6). `phaseCHPlan` (`src/gpu/fluid/phase.ts`) paces Cahn–Hilliard by
  `seconds / dx²` under the explicit limit, and `phaseCapillary` (`phaseForces.ts`) drives
  two-phase Hele-Shaw Darcy rounding on `thinGap` at `σ = (ρ_ff − ρ_w) g l_c²` on Paterson's
  `2(μ_in + μ_out)R³/(b²σ)` timescale (`1.62 s` at 256²/60, `1.74 s` at 256²/30, `1.58 s`
  at 384²/60 vs `1.93 s`). 38e points here. (38v, from RS-23.)
- **9t-2. No pull under the film (shipped, #662, with 38k-7).** The plate's pull
  acts under the standing film's window on each cell's own share. Story in
  `docs/plan-shipped.md` §9t-2 + 38k-7. Landed 2026-11-28 (thread "Re-measure the
  ferrofluid pair") with three checks re-read at the real 2 mm gap on the owner's Mac:
  `standing`'s spacing bar now from the film's own fastest-growing wavelength (0.49 of
  the pitch at the Magnet's G 3.0) and asked to widen as the domes merge; `ferrohold`'s
  compression differential reads the body, as its absolute bar does, since a cone's
  core is past three quarters with or without the pass; `ferropour`'s ring arm is a
  plate by its pour and its mass, not by how much stays black once its drops stand up.
- **9e-2. A dome's top light is a light the size of the sky** (**shipped** 2026-11-28, `npm run ringlight`, `npm run spikes` line 3b; judging §157) (S; Medium). The white dot
  `plate.ts` draws on each dome (the top light, beside the key's glint) is full where the
  surface's lean is under 0.1 and fades out by 0.35: the reflection of an overhead light
  about 75° across in the water, at a reflectance of 0.9, where a black gloss under water
  reflects 0.45% (`ferroDrop.ts`, N_FERRO / N_WATER). At the real onset the domes are flat
  crests on a heap and the dot covers 27% of the ferrofluid past 1.5 full: the ridges draw
  silver, not black with a point (`/mnt/project-files/ferro-spikes-9e1/ring-light-before-after.png`).
  A ring light round a macro lens (12 cm across at 30 cm, 4.2° of normal tilt in the water,
  lean 0.074) drawn at the same brightness (full under 0.074, out by 0.11) covers 8%, and the
  ridges go black with white lines along their crests and points on their peaks, as the
  references. Cloud lab: spikes line 3 reads 11 lit against 2.0 at the feet with it. A look
  change: film it on the Mac for the owner (Magnet Garden, Ferro Paint) before it ships, and
  run `ferrodrop`, `domes`, `ferrolook` and `spikes` with it.
  **Built 2026-11-28** (thread "Add the ring-light top light to ferrofluid",
  `gpu/wgsl/ringLight.ts`): a ring of LEDs 12 cm across round a 6.5 cm lens barrel at 30 cm,
  through the water, reflects up the axis at leans 0.0405 to 0.0740 (traced, `npm run ringlight`);
  inside that the surface shows the lens, black. Each pixel takes the share of its own normals
  (spread by the layer's curvature over the pixel's width) that land on the annulus, the
  pupil's circle overlap again, clipped at 2.5x as a ring's catchlight clips. Cloud lab, the
  spikes check's heap: 17.1% of the 4063 heap pixels past 182 with the sky-sized light, 5.4%
  with the ring (bar 8.5%); line 3 reads 10 lit tops against 1.5 at their feet (was 11
  against 2.5). The owner judges it on the Mac (judging §157).
