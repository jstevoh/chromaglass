# 38c-1b: move Marangoni passes out of oil.ts into marangoni.ts

Ships: 38c-1b

Pure move of `marangoniVel`, `marangoniFlux`, and their two prose comments from `src/gpu/wgsl/fluid/oil.ts` (lines 399–578) into `src/gpu/wgsl/fluid/marangoni.ts` as `MARANGONI_KERNELS`, spread into `KERNELS` in `src/gpu/wgsl/fluid.ts` right before `OIL_KERNELS` so `scripts/soapheap.mjs`'s frozen `old-oil` fixture can still override `marangoniFlux`. Updated `src/gpu/wgsl/fluid/oil.ts`'s header comment and `src/gpu/wgsl/fluid/README.md`.

- `src/gpu/wgsl/fluid/oil.ts`: 44,332 B (860 lines) → 34,376 B (680 lines), −9,956 B (−180 lines), under the 40 KB warning.
- `src/gpu/wgsl/fluid/marangoni.ts`: 0 B → 10,362 B (191 lines), containing the 9,995 B moved verbatim from `oil.ts` lines 399–578.
- No behaviour or WGSL output change; no new harness needed for a pure move.

## Found
- **38c-1f** (S, open): `scripts/fixtures/soapheap-old/soap.ts.txt` (frozen from `7ca0cd0`) does not export `soapStrength`, which `src/gpu/fluid.ts:62` (added by #1993, `38c-2`) and `src/gpu/fluid/layer.ts:36` (added by #2057, `47g-7`) now import, so `npm run soapheap` fails its esbuild step on `origin/main` (`6c46e85b2`).
