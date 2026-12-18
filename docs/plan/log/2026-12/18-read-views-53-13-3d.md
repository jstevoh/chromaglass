# 53-13-3d: askRead keeps one Float32Array view per ring and copies strided rows without subarray

Ships: 53-13-3d

`FluidReads.askRead` (`src/gpu/fluid/reads.ts`) now keeps one `Float32Array` view per readback
ring (`dye`, `vel`), rebuilding it only when `src.buffer !== data` (first landing or a rebuilt
ring), reuses the two-ring pair tuple and module-level field list instead of allocating array
literals per call, and replaces `src.subarray(...)` in the strided row branch with a direct
index copy.

Callers of `FluidReads.measure()` were grepped across `src/` and `scripts/`: zero callers exist
(`scripts/gpufeat.mjs` calls `measureNow()`, and `WebGPUFrameProbe.measure` is in `src/gpu/probe.ts`),
so `measure()` does not run every frame and was left untouched.

Measured on a fake device and ring returning the same `ArrayBuffer` over 10,000 warm landings
(`node --expose-gc --min-semi-space-size=512 --max-semi-space-size=512`):
- Landing path isolated (`reads.wants` false): unstrided (`L=192`) `426.5 B/call` → `0.9 B/call`;
  strided (`L=100`) `21074.8 B/call` → `2.4 B/call`.
- Full `readbackAsync()` landing: unstrided `540.4 B/call` → `115.6 B/call`; strided
  `21187.2 B/call` → `114.6 B/call` (remaining ~115 B/call is `ReadGate.wants` /
  `ReadbackRing.hasFree` array closures outside `reads.ts`).
