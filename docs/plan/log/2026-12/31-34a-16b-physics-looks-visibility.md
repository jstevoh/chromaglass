# 34a-16b: Liquid Physics Looks Group & 14 Rendered WebGPU Stills

Ships: 34a-16b

Surfaces all 14 Liquid Physics looks (`src/presetsPhysics.ts`) in a dedicated `Liquid physics` look group and ships real 240×150 WebP plate stills (< 20 KB each) rendered on Metal WebGPU:

- **Dedicated `Liquid physics` group (`src/lib/lookStills.ts`, `src/lib/README.show.md`, `src/components/GuidePanel.tsx`):**
  - Adds `'Liquid physics'` to `LookGroup` and `LOOK_GROUP_ORDER` right after `'Light show'` and routes all `PHYSICS_LOOKS` presets via `lookGroupOf`.
  - Shared automatically by the desktop Looks grid, narrow folded-desk Looks grid, and phone Looks sheet (`useLookLists.ts`).
- **14 Rendered WebP Stills (`public/looks/<id>.webp`):**
  - Captures full-bleed 240×150 WebP stills (< 20 KB) for `mica-silk`, `schlieren-plume`, `polymer-whip`, `oobleck-drop`, `living-silk`, `black-opal`, `opal-lava`, `mica-tide`, `schlieren-cinema`, `velvet-whip`, `quantum-walkers`, `chiral-edge`, `glass-pearls`, and `star-in-a-jar`.

## Found
- **34a-16b** (S, open): Dedicated `Liquid physics` look group and 14 rendered 240×150 WebP plate stills for the shipped Liquid Physics presets.

## Notes
- **34a-16b**: Verified across desktop (1440), narrow (900), and phone (390×844) look pickers with `npm run looksgrid -- --owed=preview`, plus `lint`, `sizes`, `readmes`, `planlog`, `checkguard`, `plate`, `kindlooks`, and `build`.
