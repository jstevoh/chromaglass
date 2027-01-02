# 34a-16: Zero-Procedural Solver-Coupled Frontier Lenses

Ships: 34a-16

Extends the WebGPU Cartridge ABI from 10 to 13 bindings (`@group(0)` bindings `10`–`12`) so built-in and user Cartridges read ChromaGlass's live Faraday standing-wave buffer, `SurfaceHeight` oil thickness texture, and oil/water phase texture directly on the GPU with zero extra readbacks or allocations, and upgrades the four Frontier physics lenses from procedural approximations to genuine solver-coupled optics:

- **13-Binding Solver-to-Cartridge GPU Bridge (`src/gpu/cartridgePass.ts`, `src/gpu/plate.ts`, `src/gpu/wgsl/cartridge.ts`):**
  - Extends `PlateFluidFields` with optional `faradayEta?: GPUBuffer | null`, `faradayN?: number`, `surfaceHeight?: GPUTexture | null`, and `mix?: GPUTexture | null`, populated in-place in `WebGPUPlate.prepare()` onto a preallocated `leadAux` object with zero per-frame heap allocations.
  - Adds bind group entries `@binding(10)` (`faradayEta: array<f32>`, read-only storage, 4-byte zero fallback), `@binding(11)` (`surfaceHeightTex: texture_2d<f32>`, `unfilterable-float` for universal `r32float` compatibility across WebGPU adapters, 1×1 fallback), and `@binding(12)` (`mixTex: texture_2d<f32>`, `unfilterable-float`, 1×1 fallback), plus availability bitmask flags (`+4`, `+8`, `+16`) in `U.flags`.
  - Adds bilinear WGSL preamble helpers `sampleFaradayEta(uv)`, `sampleSurfaceH(uv)`, and `sampleOilPhase(uv)` in `CARTRIDGE_PREAMBLE_WGSL` using `textureLoad` so no `float32-filterable` feature is required.
- **Zero-Procedural Solver-Coupled Frontier Lenses (`src/gpu/wgsl/physicsCartridges.ts`, `src/presetsPhysics.ts`):**
  - `oobleck-fingers` (*Oobleck Drop*): Computes Wyart–Cates frictional jamming `f_jam` from the live velocity Jacobian (`∇u`), highlights shear-thickening plug fronts and jammed Faraday-driven fingers (`sampleFaradayEta`), and tunes `oobleck-drop` with `faradayHz: 36, faraday: 0.06`.
  - `pilot-wave` (*Quantum Walkers*): Couples live `FaradayPlate.eta` standing-wave ridges, surface slope `∇η`, and curvature `∇²η` with live oil-drop pockets (`sampleOilPhase`, `sampleSurfaceH`) and meniscus refraction; tunes `quantum-walkers` with `faradayHz: 34, faraday: 0.055, oilTension: 0.76, oilBodies: 0.84` and melodic `note → faradayHz`.
  - `contact-pearls` (*Glass Pearls*): Reads live `SurfaceHeight` (`sampleSurfaceH`) and oil/water phase (`sampleOilPhase`) gradients to trace pinned contact-line capillary bridges, triple-line rim diffraction, and pearling beads; tunes `glass-pearls` with `crispEdges: 1, meniscus: 0.74, oilTension: 0.88, oilBodies: 0.96, filmHold: 0.78`.
  - `sonoluminescence` (*Star in a Jar*): Drives acoustic cavitation clustering and collapse flashes directly from live `FaradayPlate.eta` pressure antinodes (`sampleFaradayEta`), live fluid convergence `-∇·u`, and shockwave ring propagation from `prevFrame`; tunes `star-in-a-jar` with `faradayHz: 44, faraday: 0.055` and `shakeCord(0.18)`.

## Found
- **34a-16** (M, open): Zero-procedural solver-coupled Frontier lenses extending the WebGPU Cartridge ABI to live `faradayEta`, `surfaceHeightTex`, and `mixTex` fields and upgrading `oobleck-fingers`, `pilot-wave`, `contact-pearls`, and `sonoluminescence` to genuine solver-coupled optics.

## Notes
- **34a-16**: Verified all 10 built-in physics cartridges compile cleanly on WebGPU and render live solver-coupled responses alongside `lint`, `sizes`, `readmes`, `planlog`, `checkguard`, `wgsl`, `panel`, `plate`, `soundpatch`, `kindlooks`, and `build`.
