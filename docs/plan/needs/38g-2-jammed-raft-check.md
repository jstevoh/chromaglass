# 38g-2: jammed-raft check and `setBubbles` / `AirGeo` shape for facets, ellipses, and Plateau borders
Need: check
Item: 38g-2
Run: `node scripts/bubbleoptics.mjs --law`
Waits: Claude Code to write the jammed-raft lab check named by `38g-2` (red on `main`) and settle the `setBubbles` / `AirGeo` export shape for `packedShape`
Added: 2026-12-22

1. **Missing check (Claude Code lane):** `38g-2` asks to measure "facets on a jammed raft in the lab", but no script in `scripts/` or `scripts/checks.json` tests jammed-raft wall facets, curved `dropWall` arcs (`1/R_s − 1/R_b`), stretched ellipse rendering from `packedShape`, or `SPLIT_D` necking (`src/lib/bubbleStep.ts:43`). Existing bubble checks (`bubbles`, `bubblephysics`, `bubblelook`, `bubbleround`, `bubbleoptics`, `bubblenotch`, `bubblespoke`, `airlens`) cover other claims.
2. **Cross-domain export shape change:** `packedShape` (`src/lib/bubbles.ts:177, 583-586`) is currently passed only through `plateUniformsParts.ts:461` to `bubbleShape` (`src/gpu/wgsl/plateFields.ts:20`, capped at 40 entries and read by no shader), not through `setBubbles` (`src/gpu/fluid/fields.ts:604`, `src/gpu/air.ts:213`, called from `src/sim/speciesPoll.ts:207`). Carrying stretch and any wall geometry for up to `AIR_LOOK_SPAN` (512) bubbles requires widening `setBubbles` and `AirGeo` (`src/gpu/air.ts:28, 160`; `src/gpu/wgsl/bubbleShape.ts:53, 87-105`) across `src/sim/` and `src/gpu/`.
3. **What is needed:** A Claude Code check that measures facets / curved walls on a jammed raft (and stretched ellipses / necking if scoped into the same PR) and fails on `main`, plus the agreed `setBubbles` / `AirGeo` shape once open PR `#1870` (`38h-16b`, which edits `bubbleShape.ts`, `bubblesDrops.ts`, and `bubbles.ts`) finishes.
