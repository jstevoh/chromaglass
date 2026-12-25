# 47a-2a: real molecular diffusion in the closeup's fine dye window

Ships: 47a-2a

The closeup's fine dye fields (`src/gpu/fineDye.ts`, `src/gpu/wgsl/fineDye.ts`) previously carried dye with zero molecular diffusion, so filaments kept their initial edge for the entire lifetime of a field instead of blurring by sqrt(2Dt) (~0.09 mm in 10 s, about 1.5 texels at 6x on a 0.2 m dish).

Added `FINE_DIFFUSE_WGSL` (explicit conservative 5-point finite-volume Laplacian with zero-flux Neumann boundary clamping, substepped within `FINE_DIFF_LIMIT = 0.2` up to `FINE_DIFF_MAX_SUBS = 64`) and wired `FineDye.step` to accumulate real elapsed seconds (`p.magnetSeconds`) and `this.dishMetres` from `src/gpu/fluid/passes.ts`. Freshly seeded or reseeded fields pass `diff = 0` on their birth step so snapshots are not diffused before their first step of real time. When the closeup window is off, `FineDye` does not run and rendered frames are byte-equal to `main`.

Measured with `npm run moldiff` (new harness, `scripts/moldiff.mjs` and `scripts/moldiff-entry.ts`):
- On `main` (fault baseline): 0.2 m dish 6 s `sx 0.00 um (100.00%), sy 0.00 um (100.00%) vs sqrt(2Dt) 69.28 um`; 0.025 m dish 2 s `sx 0.00 um (100.00%), sy 0.00 um (100.00%) vs sqrt(2Dt) 40.00 um`; 0.2 m dish 180 x 1/30 s `sx 0.00 um (100.00%), sy 0.00 um (100.00%) vs sqrt(2Dt) 69.28 um`; window-off hashes `sha6xOff=e5a3c71b56445815 sha1xOn=a40e1a2e81b2b911`.
- After fix: 0.2 m dish 6 s `sx 69.21 um (0.11%), sy 69.21 um (0.11%) vs sqrt(2Dt) 69.28 um`; 0.025 m dish 2 s (substepped) `sx 40.00 um (0.00%), sy 40.00 um (0.00%) vs sqrt(2Dt) 40.00 um`; 0.2 m dish 180 x 1/30 s `sx 69.24 um (0.05%), sy 69.24 um (0.05%) vs sqrt(2Dt) 69.28 um`; flat pool `max |f0.a - 1| = 1.192e-7`; window-off hashes unchanged (`sha6xOff=e5a3c71b56445815 sha1xOn=a40e1a2e81b2b911`, `1x diff=0`).

## Found
- **47a-2a** (S): molecular diffusion at `D_MOLECULAR` in the closeup's fine dye fields (`FINE_DIFFUSE_WGSL`, `npm run moldiff`).

## Notes
- **47a-2**: molecular diffusion shipped as **47a-2a** (`npm run moldiff`). Still open from 47a-2: capillary and Marangoni forces at the window's scale, and giving the back plate (`layer1`) its own fine window (note `scripts/eargc.mjs:519` currently pins `fullBack.fineWindow === null && fullBack.windows === 0`). Also owed to checks: registering `npm run moldiff` in `scripts/checks.json` and adding `FINE_DIFFUSE_WGSL` to `FINE_KERNELS` in `scripts/wgsl-entry.ts` (no existing check edited here).
