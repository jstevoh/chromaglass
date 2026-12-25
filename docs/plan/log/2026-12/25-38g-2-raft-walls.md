# 38g-2: pressed air pockets share one wall

Ships: none

Shared Laplace walls are drawn between touching air pockets in the WebGPU plate (`src/gpu/air.ts`, `src/gpu/wgsl/bubbleShape.ts`). `WebGPUAir.setBubbles` finds touching pairs (`|R - Q| < D < R + Q`) once on the CPU and packs up to 16 neighbour indices per bubble into the tail of `airGeo` (leaving the leading `2 * cap` `[disc, rim]` pairs intact for `plateSurface.ts`, and keeping `setBubbles`'s signature unchanged). `airDisc` cuts each pocket's rim ray against every touching neighbour's Laplace wall (curvature `1/R_small - 1/R_big`, straight between equals, bulging into the larger pocket), and `airHere` checks `best`'s touching neighbours when `best` does not strictly contain the point (`bestIn <= 0`). `--owed=facet,arc,raft` is removed from `scripts/checks.json`.

Before (`origin/main`, `a33d89060`): `npm run bubbleraft` printed `7/10 checks passed` — facet 31.9 / 32.1 px, arc 17.4 / 25.7 px, raft 8.6 / 6.9 px (bar 2.5 px).
After: `npm run bubbleraft` printed `10/10 checks passed` — facet 0.6 / 0.6 px, arc 0.6 / 0.6 px, raft 0.4 / 0.4 px (bar 2.5 px), free side 0.8 px.

## Notes
- **38g-2**: the shared Laplace walls are in (`facet`, `arc`, `raft` pass `npm run bubbleraft`); stretched ellipses (`packedShape`), necks past `SPLIT_D`, and the Plateau border's width stay open (`docs/plan/needs/38g-2-jammed-raft-check.md`). The Mac's Metal plate has its own bubble drawing and still needs the same wall cut. `src/gpu/wgsl/plateSurface.ts` still reads only discs and rims for Physical light's thickness pass.
