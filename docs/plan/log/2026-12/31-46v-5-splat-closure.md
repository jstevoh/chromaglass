# 46v-5: hoist splatParticles timing callback out of per-frame draw loop

Ships: 46v-5

Hoists `(label: string) => gpu.stage?.profiler.renderPass(label)` to a single `splatTiming` binding inside `makeDraw` in `src/engine/frame/draw.ts` (matching `readSpecks` and `FluidFields.particleTiming` from `46v-4`), eliminating the per-frame, per-layer closure allocation inside the `fluidsRef.current` particle splat loop.

## Found
- **46v-6** (S, open): `src/gpu/fluid/passes.ts:150` allocates `(label) => this.profiler.renderPass(label)` inside `this.air.splat(...)` on every step when air bubbles are active.

## Notes
- **46v-5**: Zero visual or shader change (`same-look`). Verified with `npm run particles`, `npm run lint`, `npm run sizes`, `npm run planlog`, and `npm run build`.
