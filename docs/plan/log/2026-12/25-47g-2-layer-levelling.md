# 47g-2, 47g-3: the drop layer levels by weight and surface tension, and goes with the plate across a regrid

Ships: 47g-2, 47g-3

**47g-2, capillary levelling.** The layer under a Marangoni drop levelled by its weight alone, and
even that was explicit with its face conductance capped at 0.06 a sub-step, so a short ripple neither felt the surface's
curvature nor levelled at the weight's own rate. The pressure under the surface is now
P = H − ℓ² ∇²H, ℓ² = σ / (ρ g Δx²) (water's σ, 3.0 cells² at 128 across, 6.8 at 192), and the
levelling is solved implicitly once a step: the coupled pair u − ∇·(M ∇p) = H, p − u + ℓ² ∇²u = 0
with M = kG H³ on the faces, by a multigrid of the layer's own (2×2 block red-black Gauss–Seidel,
face mobilities restricted face by face, two V(2,2) cycles a step, warm-started from the last
step's pressure). The sub-steps then move water, dye and film down that solved pressure, so the
Marangoni pull keeps its own limiter and the fourth-order term costs no sub-step. `LAYER_GRAVITY_CAP`
is gone.

The known answer is a ripple's decay: one of grid eigenvalue λ = 4 sin²(π / wavelength) keeps
1 / (1 + kG λ (1 + ℓ² λ)) of its height each step. `npm run marangonidrop` line 6, new:

| ripple | answer | main | now |
| --- | --- | --- | --- |
| 1 mm, 8 cells | 0.3158 | 0.4519 (43% off) | 0.3159, 0.3158, 0.3158, 0.3162 (0.13% off) |
| 1 mm, 32 cells | 0.9457 | 0.9498 (0.43% off) | 0.9457 each step |
| 0.3 mm, 8 cells | 0.9447 | 0.9790 (3.6% off) | 0.9447, 0.9447, 0.9448, 0.9448 |

The drop's own lines held with no bar moved: at 0.3 mm and 8 s the rim stands at r 0.183 (main
0.182, bar 0.182 ± 0.016) with H 1.400 (main 1.424: the curvature rounds the rim's crest), the
thinnest point 0.144 (main 0.126), the spreading exponent 0.293 (main 0.292), deeper-spreads-farther
×2.51 (main ×2.48); volume and dye conserved to 3.1e-7 and 2.8e-7 (bars 1e-5).

**47g-3, the regrid.** A move to another grid started the new one with the layer at rest, so a
resolution change in the middle of a drop erased the hole and the rim. `FluidLayer` now hands over
H, the rest depth and what is left of the settle clock, and the new grid takes H by area
(`carryArea`, exact overlap weights), so the water's volume does not move. Line 7, new: two crossed
ripples moved 128 → 192 land within 1.2e-7 of the old layer's area mean worked on the CPU, mean H
moves 3.0e-10, the carried ripple then keeps 0.7692 of its height a step where 192's own answer is
0.7692; 192 → 128 lands within 1.9e-7. On main the same line reads "the new grid has no layer".

**47g-5, fingering: measured, not shipped.** With the capillary term present a CPU copy of the
same equations was run for a drop on a noisy and on a heaped layer, reading the ring's Fourier
modes 6 to 30 (the grid's fourfold ones left out) between 0.5 and 0.9 of the dye's reach against
the streak bar of 0.1. At 256 across: 0.3 mm with 2% noise 0.0010 (nothing); 0.3 mm with the drop
heaped ×2, 0.0069; 0.1 mm heaped ×2, 0.075 at 4 s and 0.066 at 8 s (peaks 0.108), top mode 6;
0.1 mm with 5% noise and heaped ×4, 0.058 then 0.094 (peak 0.148), top mode 14 then 6. At 512 and
0.1 mm 0.119 then 0.161, modes 11 then 7, but with the Marangoni face limiter firing on thousands
of faces, so that reading is partly the limiter's. Without the capillary term the same case reads
0.17 with H running 0 to 4.2: surface tension lowers the streaks, as Troian's wavelength selection
says it should. So: no fingers at the app's depths and grids, and the item stays open (Notes).

Two faults the review of this change found, both fixed in it. A layer still settling when Pool
Depth was turned to 0 stayed marked live (nothing stepped it, so nothing ended it), the plate went
on being handed its depth and a regrid would have carried it: the layer is now dropped on the first
step at 0, and line 7 asks it (without the fix: "the plate is handed 1.000 mm and a move carries a
layer"). And the solve's six kernels were asked for from `layerWanted`, which the carrier stage's
gate skips whenever an earlier clause is already true, so they could have compiled on the frame the
first drop landed: they are asked for from `carrierWetWanted`, which runs every step. Line 7 also
reads, straight after the move and before any step, the depth the plate is handed (1.000 mm) and
the settle clock (119.90 s, the old solver's to the bit).

No setting and no control changed, so there is no phone version to build. Inert at Pool Depth 0 as
before.

## Found
- **47g-11** (M, open): the Marangoni pull is still explicit under `LAYER_MAX_SUBS` = 32. kM grows fourfold per grid doubling, so past about 256 across (or under 0.3 mm) the 0.24-cell face limiter clips the front instead of the physics setting its speed: at 512 and 0.1 mm it fired on 4,214 faces in 4 s. Make the pull implicit too (the film's Π frozen over the step, in the same solve) or lift the sub-step count from the measured kM, with a line in `marangonidrop` holding the rim's exponent at 512.
- **47g-12** (S, open): the levelling uses clean water's σ (0.072 N/m) everywhere, under the film too, where the surface tension is lower by the film's own Π (up to about 0.04 N/m under soap). A named shortcut: ℓ² should read σ − Π per cell, which makes the curvature operator's coefficient vary in space and the solve's second block row with it.
- **47g-13** (S, open): the film that drives the layer is not carried across a regrid. RM-D's oil film and a pour's surfactant film with its desorption clock are `FluidWet`'s state (`oilSpread`, `pourFilm`, the private `filmClock`), so after a move the layer keeps its shape and levels but is no longer pulled. Carry them in `wet.ts` (`handOver`/`takeOver` there, by area as the layer is), with a line in `marangonidrop` for a move in the middle of a spreading drop. Held out of this PR because `wet.ts` is under another open PR.
- **47g-14** (S, open): the levelling solve is about 140 small dispatches a step on six levels (about 200 at 1024 across) while a layer is live. Fold a level's red and black sweeps into fewer passes if the real-GPU reading asks for it (`docs/plan/needs/47g-2-layer-solve-mac.md`). The solve's levels hold three `rgba32float` textures each, about 64 bytes a cell over all of them (38 MB at 768 across, 67 MB at 1024), made on the layer's first step and kept until the solver is disposed; two of the three need one channel, so `r32float` for those would halve it.
- **47g-15** (S, open): the levelling lags the Marangoni pull by one step (the pressure is solved from H at the step's start and held through its sub-steps). First order in time and stable; a second solve at the half step would make it second order if a reading ever shows the rim's crest ringing.
- **47g-16** (S, done here on the owner's answer): `filmgrid` line 4 (milk at 512 with Pool Depth at 1 mm) read red on its guard, not on its measure. The colour carries no checkerboard (0.0%), but at the end of the pour it covers 29 tiles where the line asks for 30 or more (main: 37), and 37 a sixth of a second on (main: 45). The pour is 4 mm in radius against a capillary length of 2.7 mm, so surface tension is as strong as weight at this size and holds the hole the film opens: the colour reaches 0.0279 of the plate's width at the end of the pour where main's reaches 0.0319 (0.0326 against 0.0381 a sixth of a second on), with the dye's sum the same to five figures (247.46). Run three ways to name the cause: eight V-cycles instead of two read the same 29 and 37 tiles, so the solve is converged; with ℓ² set to 0 (weight alone, still implicit) the colour reads 37 and 45 tiles, as on main. Asked which to change, the owner chose a longer pour over a lower guard (2026-12-25), so line 4 now holds the milk fifteen steps (a quarter of a second) where the other lines hold ten; the bar (10%) and the guard (30 tiles) are as they were. Measured for the length: 29 tiles at ten and at twelve steps, 37 from thirteen on; at fifteen the line reads 0.0% of 37 tiles at the end of the pour and 0.0% of 45 a sixth of a second on, the figures main read at ten. `HOLD_POOL` in `scripts/filmgrid.mjs` carries the reason; the need's file is gone with this answer.

## Notes
- **47g-5**: stays open, narrowed. What a clean reading needs: 47g-11 first (so the limiter is not what breaks the ring), then the ring-mode measure used here as a line on the GPU layer at 512 and 0.1 mm, with a heaped drop, the bar on modes above the grid's fourfold ones and a wavelength near Troian's. Not to be promised as a look until that reads above 0.1 without the limiter.
- **47g-10**: `layerpull` under software WebGPU reads 3 of 7 on main and 3 of 7 here, with one line swapped. The conservation lines and the soap drop's shape read as on main (dye off 4.56e-5 and 1.43e-5; main 4.54e-5 and 2.23e-5). The soap line's exponent now passes. The alcohol line's exponent turns red on its "never moves back" clause: rim r 0.121 → 0.158 → 0.154 → 0.193 (main 0.119 → 0.152 → 0.171 → 0.193). The radial profiles are the same to 0.003 on both: the rim is a flat plateau eight cells wide (H 1.058 to 1.063 at 0.5 s, 1.041 to 1.045 at 1 s) whose outer edge runs out alike (cell 22 at 0.5 s, 29 at 1 s), and the line's rim finder takes the highest cell of that plateau, which the capillary term moves by a cell or two. When 47g-10 is taken up, read the front as the plateau's outer half-height, not its highest cell. `layerpull` is not in `scripts/checks.json`, so no run on main changes colour.
- **38w-3b**: `pourstreaks` reads as on main, its owed streaks line red with the same numbers (angular contrast 0.003 for milk, 0.003 for the control).
