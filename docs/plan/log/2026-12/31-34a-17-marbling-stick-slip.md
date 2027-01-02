# 34a-17: Milestone 4 — Razor-Sharp Marbling, Oil/Water Dye Partitioning & Stick-Slip Kinematics

Ships: 34a-17

Adds two solver-coupled thin-gap dials (`oilPartition` and `stickSlip`, both default `0` for bit-identical zero-regression on all existing looks) and two curated Liquid Physics showcase looks (**Ebru Marble** and **Glass Slip**) with rendered WebGPU stills:

- **Strict oil/water dye partitioning & conservative TVD marbling (`src/lib/marbling.ts`, `src/gpu/wgsl/marbling.ts`, `src/gpu/fluid/cover.ts`):**
  - `dyeDispersePartition` gates diffusive and Taylor–Aris shear-dispersive dye flux across oil/water interfaces (`mix.r`) by a symmetric hydrophobic barrier `exp(-24 · oilPartition · |φ_L − φ_R|)`, preserving exact total pigment mass (`fE(p) ≡ fW(p+1)`) while blocking cross-phase bleed.
  - `marbleSharpen` runs a conservative minmod-limited TVD anti-diffusive compression pass (capped at 0.20 of donor mass and gated by the same phase barrier) so combed Ebru / Suminagashi bands stay razor-sharp without ringing or negative pigment.
  - Implemented via `FluidCover.disperseWanted` / `FluidCover.disperseDye` overrides so `src/gpu/fluid/passes.ts` stays untouched at its size ceiling.
- **Hand-on-glass Coulomb/Stribeck stick-slip kinematics (`src/gpu/wgsl/marbling.ts`, `src/gpu/wgsl/thinGap.ts`, `src/gpu/fluid/cover.ts`):**
  - Passes `stickSlipStrength(p.stickSlip ?? 0)` in `thin rim edge`'s unused 8th float (`R.b.w`) with zero extra buffers or bindings.
  - `STICK_SLIP_STEP` in `hsPrep` multiplies wall drag below the Stribeck yield velocity `v_c` (`kdt *= 1 + 14 · s · (1 − f_rel)`) to pin slow cover-glass drift and slow drags to the glass, then releases sharply past yield with a bounded elastic-meniscus snap.
- **Full surface parity & showcase looks (`src/presetsPhysics.ts`, `public/looks/ebru-marble.webp`, `public/looks/glass-slip.webp`):**
  - Wired across Desk (`ChemistrySections.tsx`), Phone (`RemoteThinGap.tsx`), MIDI (`panelLearnable.ts`), `sceneMap.ts` (`PER_LAYER`), `deskPins.ts`, `controlHelp.ts`, `settingsMap.ts`, `server/device-dials.json`, `kit/` schemas & docs, `mcp/assistant-settings.json`, and `docs/guide.md`.
  - Adds **Ebru Marble** (`ebru-marble`) and **Glass Slip** (`glass-slip`) to `PHYSICS_FRONTIER_LOOKS` (16 Liquid Physics looks total) with rendered 240×150 `<20 KB` Metal WebGPU stills.

## Found
- **34a-17** (M, open): Implement razor-sharp marbling (`oilPartition`), strict oil/water dye partitioning, and hand-on-glass stick-slip kinematics (`stickSlip`) with full parity and rendered showcase looks.

## Notes
- **34a-17**: Verified with `npm run wgsl`, `npm run lint`, `npm run sizes`, `npm run readmes`, `npm run planlog`, `npm run assistantsettings`, `npm run plate`, `npm run kindlooks`, `npm run panel`, `npm run kit -- --only=dials,byline,made,lock,page`, real Metal WebGPU `LOOKS_ONLY=ebru-marble,glass-slip npm run looks`, and `npm run looksgrid`.
