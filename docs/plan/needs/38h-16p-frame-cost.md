# 38h-16p: neighbour meniscus guide-light ray march's plate pass cost on the MacBook Pro
Need: mac
Mac: mbp
Item: 38h-16p
Run: npm run framecost -- --looks oil-and-water --display native --query "set=plateScale=regular;macroZoom=1"
Run: npm run framecost -- --looks oil-and-water --display native --query "set=plateScale=regular;macroZoom=2"
Waits: the plate pass milliseconds before and after 38h-16p at zoom 1 and Regular 2x, against a bar of 0.3 ms extra per frame
Added: 2026-12-26

38h-16p adds one outward `air0` ray march (up to 16 `textureLoad` steps of half a gap,
`max(rho, cellUv)`) and at most one `wallGuideLight` evaluation (4-tap chord integral, early-out
when `cosB` misses the stray-glow cone) inside `src/gpu/wgsl/plate/bubblesDrops.ts`. It runs only
inside `if (dropCam < 0.999)` and `if (traces)` (pixels inside a bubble's own curved rim band,
never outside a bubble, never on a pancake's flat middle, and never in the closeup). The cloud
cannot measure Metal frame cost. Compare the plate pass on the MacBook Pro on `main` before this
PR's merge and after, at zoom 1 and Regular 2x (the two lines above, under maclock, on a look with
bubbles up such as `oil-and-water`), confirming the added cost is under 0.3 ms per frame.

After 38h-16p-2 and 38h-16p-3 (same two commands above): the outward march still makes at most
16 `textureLoad` steps and at most 1 `wallGuideLight` evaluation per rim-band pixel; bright field
stays at 4 `lampPass` calls (8 `pupilPass` calls, `rMax` 0.84, ring branch folded out by
`displayLean.ts`), while pure Dark Field (`U.darkField >= 0.999`) runs 4 × 3 `darkLight` channels
(12 `pupilPass` calls, 0 `lampPass` calls, tighter early-out `rMax` 0.75), and mixed Dark Field
(`0.001 < U.darkField < 0.999`) runs 4 × (3 `darkLight` + 1 `lampPass`, 20 `pupilPass` calls).
