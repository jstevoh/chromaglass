# 34a-18: Discovery GPU Modules — Active Nematic Q-Tensor & Magneto-Acoustic Superlattice

Ships: 34a-18

Adds the lazy GPU 2D Beris–Edwards `Q`-tensor active nematic solver (`activeNematic`, default `0`) docked to oil menisci (`mix.r`), binds it into `WebGPUCartridgePass` (`@binding(13)` `nematicQTex`, flag `+32`) to drive **Living Silk** from live GPU topological defects (`±1/2`), and adds the **Magnetic Lattice** magneto-acoustic ferrofluid × dual-tone Faraday superlattice showcase look:

- **2D Beris–Edwards `Q`-Tensor GPU Solver (`src/lib/nematic.ts`, `src/gpu/wgsl/nematic.ts`, `src/gpu/nematicPlate.ts`, `src/gpu/fluid/cover.ts`, `src/gpu/fluid/fields.ts`)**:
  - Lazy 128×128 `rgba32float` PingPong (`(Q_xx, Q_xy, S, qCharge)`) allocated only while `activeNematic > 0.001` and disposed immediately when turned off (zero VRAM and zero GPU work on all existing looks).
  - Evolves advective transport + active self-propulsion `-ζ∇·Q`, flow co-rotation and strain-rate alignment, Landau–de Gennes ordering, Frank elasticity, planar oil-meniscus anchoring (`mix.r`), and exact 2×2 plaquette topological winding charge (`±1/2` comets and trefoils).
- **14-Binding Cartridge Bridge & Active Nematics Upgrade (`src/gpu/plate.ts`, `src/gpu/cartridgePass.ts`, `src/gpu/wgsl/cartridge.ts`, `src/gpu/wgsl/physicsCartridges.ts`)**:
  - Exposes `fields.nematicQ` read-only through `WebGPUPlate.leadFields` into `WebGPUCartridgePass` (`@binding(13) nematicQTex`, `sampleNematicQ(uv)`).
  - Upgrades `active-nematics` (**Living Silk**, `activeNematic: 0.78`) to render crossed-polarizer 4-brush Schlieren extinction crosses, Michel–Lévy birefringence, warm `+1/2` motile comet cores, and cool `-1/2` trefoil cores directly from the live GPU `Q`-tensor solver.
- **Magneto-Acoustic Ferrofluid × Faraday Superlattice (`src/presetsPhysics.ts`, `src/presetPlate.ts`, `src/presetsDrumPlaces.ts`)**:
  - Adds **Magnetic Lattice** (`magnetic-lattice`) combining dual-frequency Faraday quasi-crystal waves (`32 Hz + 48 Hz`), Rosensweig ferrofluid labyrinth (`phaseAmount: 0.65`, `magnetStrength: 0.68`, `ferroLabyrinth: 0.42`), hydrophobic oil partitioning (`0.55`), and refractive wave-caustic optics (`physicsLensType: 6`), with Metal WebGPU rendered stills for both `living-silk` and `magnetic-lattice`.
- **Full Surface Parity**: Wired across `src/types.ts`, `src/lib/{controlHelp,deskPins,panelLearnable,sceneMap}.ts`, `src/components/settings/ChemistrySections.tsx`, `src/components/phone/RemoteThinGap.tsx`, `docs/guide.md`, and auto-generated `mcp/`, `server/`, and `kit/` contracts.

## Found

- **34a-18** (M, open): Implement lazy 2D Beris–Edwards active nematic `Q`-tensor GPU module docked to oil menisci, upgrade Living Silk, and add Magneto-Acoustic Ferrofluid × Faraday Superlattice (`magnetic-lattice`) with rendered WebGPU stills.
