# 38h-9: closeup dye hole outside the rim and screen-scale pigment grain at zoom

Ships: 38h-9

Two changes in the plate shader for the closeup (`PLAN 38h-9`, found doing 38h-7 part 2):

1. **Dye hole and relief outside the rim in the closeup (`src/gpu/wgsl/bubbleShape.ts`).**
   `bubbleColumn` and `bubbleRelief` already replaced the solver grid's cleared-dye ramp outside a bubble's rim (`r >= h.rim && r < h.rim + hole`, `COLUMN_HOLE = 3.0`, `RELIEF_HOLE = 3.0`) with the full-depth liquid mirrored past the hole (`pastHole`), guarded against neighbouring bubbles, for the projector (`dropCam < 0.999`). Both short-circuited on `dropCam >= 0.999`, so in the closeup `layer0` still read the solver's thinned-dye ramp just outside the rim (the pale fringe measured at 119 against the liquid's 105 on the lamp ground, none on black). Both now run outside the rim in the closeup as well; inside the rim (`r < h.rim`), both still return `none` when `dropCam >= 0.999` so `airLiquid`/`airColumn` and `npm run airlens` remain unchanged until `38h-18e`.
2. **Pigment grain kept at screen scale past 1x zoom (`src/gpu/wgsl/plate/detail.ts`).**
   `pigmentGrain` evaluated `grainAt` at `U.grainScale` (default 110 across the whole plate), which grows 4x or wider at zoom 4 and over. Past `U.camZoom > 1.0`, it now steps the lattice up with `clamp(log2(max(U.camZoom, 1.0)), 0.0, 6.0)` across adjacent power-of-two octaves on the same flow-carried coordinates `(a, b)`, blended with equal-power smoothstep weights (`cos(t)`, `sin(t)`) and per-octave lattice offsets (`vec2f(k * 17.3, k * 29.7)`) so variance stays level and nothing pops or swims during a zoom. At `U.camZoom <= 1.0`, it executes only the single base octave (`o0 = vec2f(0.0)`), identical to before.

## Notes
- **38h-9**: GPU checks (`npm run closeupdepth`, `npm run wgsl`, `npm run airlens`, `npm run bubbleround`, `npm run grainedge`) could not run on this Mac during this run because deploy run `51069978402` (`show` shard, 26+ min) held the Mac GPU lock for over 15 minutes. Check owed: `npm run closeupdepth` should also print and assert the fringe's excess brightness 1 to 1.5 radii out (outside the rim on the lamp ground).
