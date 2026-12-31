# 34a-13: Visual-QA Polish Across All 8 Physics Lens Shaders

Ships: 34a-13

Refines all 8 optical/material Physics Lens WGSL shaders in `src/gpu/wgsl/physicsCartridges.ts` based on frame-by-frame visual QA of real offscreen WebGPU renders of all 14 Physics Looks:

- **Eliminates unintended bright bottle-dye backgrounds (`U.col2.rgb`):**
  - `sonoluminescence` (`Star in a Jar`): switches the chamber abyss from bright bottle dye to true darkroom midnight-indigo (`vec3f(0.005, 0.012, 0.032)`), replaces raw hash noise with smooth analytical Bjerknes Lichtenberg bubble trees, and sharpens the 6 Rayleigh–Plesset 15,000 K UV-cyan cavitation stars and shockwave rings.
  - `odd-viscosity` (`Chiral Edge`): anchors the interior in obsidian-jade and drives chiral boundary tangents from smooth `fluidDye` + `fluidField` + `fluidVel` meniscus gradients so unidirectional emerald and molten-gold solitons wrap every liquid interface cleanly without coarse grid stippling.
  - `oobleck-fingers` (`Oobleck Drop`): deepens valleys into dark gunmetal-obsidian so sculpted molten-bronze rims and liquid-chrome specular glints read in crisp 3D chiaroscuro.
- **Replaces pixelated `noiseTex` hash speckles & straight grids with smooth analytical geometry:**
  - `contact-pearls` (`Glass Pearls`): replaces the diagonal `uv.x + uv.y` lattice with bounded fluid-advected organic Voronoi droplets featuring analytical spherical-dome normals, RGB chromatic prism refraction, studio specular glints, and warm turquoise/amber internal caustics.
  - `elastic-turbulence` (`Polymer Whip` & `Velvet Whip`): replaces `noiseTex` confetti with continuous 3-octave analytical fluid-stretched gossamer filaments.
  - `active-nematics` (`Living Silk`): replaces `noiseTex` with a 100% smooth analytical 3-octave Q-tensor director so 4-brush Schlieren crosses stay velvety edge-to-edge with zero corner confetti.
  - `cholesteric-opal` (`Black Opal` & `Opal Lava`) & `rheoscopic-mica` (`Mica Silk`): deepens Australian black-opal contrast with backlit-aware glazing for `Opal Lava` and adds gentle filmic highlight roll-off on `Mica Silk`.

## Found
- **34a-13** (S, open): Visual-QA shader polish pass across 8 Physics Lens WGSL engines in `src/gpu/wgsl/physicsCartridges.ts`.

## Notes
- **34a-13**: Verified 10/10 WGSL compilation on Dawn/WebGPU (`WebGPUCartridgePass.compile`), visual before/after renders across all tuned looks, and `npm run lint`, `npm run build`, `npm run panel`, `npm run sizes`, `npm run planlog`, and `npm run readmes`.
