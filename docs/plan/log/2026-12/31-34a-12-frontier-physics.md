# 34a-12: Part-2 Frontier Liquid Physics Engines, 4 Curated Looks & Shader Polish

Ships: 34a-12

Expands ChromaGlass's live solver-driven Physics Lens library from 6 to 10 engines by shipping all four Part-2 Frontier / Unsolved Liquid Physics WGSL engines alongside 4 curated house looks, visual polish for `oobleck-fingers` and `active-nematics`, and a Cartridge Studio Frontier starter:

- **`src/gpu/wgsl/physicsCartridges.ts`:**
  - Adds **`pilot-wave`** (Couder–Bush hydrodynamic quantum walkers surfing their own decaying Faraday standing-wave interference field), **`odd-viscosity`** (Avron–Vitelli skew-symmetric perpendicular Laplacian `ν_o ∇²u⊥` driving strictly unidirectional emerald-and-gold chiral boundary waves), **`contact-pearls`** (De Gennes advancing/receding wetting hysteresis + Plateau–Rayleigh capillary necking into chromatically refracting glass pearls), and **`sonoluminescence`** (acoustic FFT standing waves + Bjerknes dendritic Lichtenberg bubble trees collapsing on bass drops in 15,000 K UV-cyan star-flashes and optical shockwave rings).
  - Polishes **`oobleck-fingers`** to compute finite-difference surface normals directly from the jammed Faraday standing-wave relief heightfield (lifting specular liquid-bronze & chrome column visibility dramatically), smooths **`active-nematics`**'s Q-tensor director noise for velvety edge-to-edge 4-brush extinction crosses, and widens **`elastic-turbulence`** filament legibility + tunes **`velvet-whip`** so magnetic polymer threads glow cleanly under Slide film stock.
- **`src/lib/physicsLens.ts` & `src/components/settings/MotionSections.tsx`:** Extends `PHYSICS_LENS_TYPES` / `PHYSICS_LENS_IDS` / `PHYSICS_LENS_HINTS` to all 10 materials (`Pilot Wave`, `Odd Visc`, `Pearls`, `Sonolum`) in a clean 2×5 radiogroup inside Settings → Motion → Fluid Physics.
- **`src/presetsPhysics.ts`, `src/presetPlate.ts`, `src/presetsDrumPlaces.ts`, `src/lib/lookPick.ts`:** Adds 4 curated Frontier house looks (**Quantum Walkers**, **Chiral Edge**, **Glass Pearls**, **Star in a Jar**) with dedicated bottle palettes, pours, physical liquids, and drum-placed musical patches (14 Physics Looks total), and raises `RECENT` memory from 20 to 24 so 200-pick Surprise Me coverage stays above 90% across 76 house looks.
- **`public/cartridges/starters.mjs`:** Adds the `pilot-wave-walkers` Frontier starter cartridge to Cartridge Studio so creators can remix Faraday pilot-wave physics in the browser.

## Found
- **34a-12** (M, open): Part-2 Frontier Liquid Physics engines (`pilot-wave`, `odd-viscosity`, `contact-pearls`, `sonoluminescence`), 4 curated house looks, Oobleck/Nematics/Velvet-Whip visual polish, and Cartridge Studio Frontier starter.

## Notes
- **34a-12**: Verified with `npm run panel`, `npm run lint`, `npm run build`, `npm run assistantsettings`, `npm run filecheck`, `npm run showkit`, `npm run sizes`, `npm run planlog`, `npm run desklayout`, `npm run deskmemo`, `npm run drumplaces`, `npm run sanitize`, `npm run plate`, `npm run readmes`, and a Dawn/WebGPU `WebGPUCartridgePass.compile()` test across all 10 built-in physics WGSL shaders.
