# 38w-19c: drop open-plate squeeze sweeps and squeezeVelBuf

Ships: 38w-19c

Since 38w-19 (#1754), the old (open) plate's `squeezeVelBuf` pushed the liquid by a single
plate-wide Darcy weight (`-(cover^2 / 12 nu) grad p`) so the dome's varying gap could not
inject curl. In a Hele-Shaw cell, a constant-weight pressure gradient is curl-free, so the
same step's projection removes all of it immediately afterward; the lasting effect of a
squeeze is the mass source in the projection's divergence (`src/gpu/wgsl/fluid/pressure.ts`).
The open plate therefore paid 10 `squeezeRedBlack` dispatches (`SQUEEZE_SWEEPS` x 2 colours)
and 1 `squeezeVelBuf` dispatch every step for nothing the liquid keeps.

Removed the `squeezeRedBlack` sweeps and `squeezeVelBuf` dispatch from `WebGPUFluid.step`'s
squeeze stage (`src/gpu/fluid.ts`), stopping after `squeezeUpdate` on both thin and open
plates (and guarding the compute pass on `!deltasApplied || this.gapNeedsShape(p)` so an open
plate whose deltas already ran `squeezeUpdate` opens no empty pass). Kept `squeezeUpdate`
because `mixForce`, `forcesB`, `phaseRelax`, and `phaseCHVolume` bind `squeeze.read`.
Removed the now-unused `squeezeRedBlack` and `squeezeVelBuf` kernels from
`src/gpu/wgsl/fluid/gap.ts` (and their unused `PACKED` / `PACKED_BILERP` imports), removed
them from `oldPlateBuilds`, and dropped the unused `SQUEEZE_SWEEPS` import in
`src/gpu/fluid.ts`. Kept `export const SQUEEZE_SWEEPS = 5` in `src/gpu/fluid/constants.ts`
because `scripts/stepcuts.mjs` bundles it directly to assert the baseline control. Took
`squeeze` out of `--owed=` in `scripts/checks.json` (`--owed=chsub`).

GPU verification (`stepcuts`, `heldpress`, `presslift`, `physics`, `wgsl`) could not run
during this session because `maclock` was held by `mutation run (weekly)` (started
`2026-12-20 03:30:46`, 172 -> 186 min while waiting); stopped after 15 minutes per the
feed brief.

## Found
- **38w-19c-spress** (S, open): `this.spress` (`src/gpu/fluid/core.ts`, cleared in `core.ts`
  and `src/gpu/fluid/wet.ts`) is now only allocated and cleared; nothing reads or writes it
  after `squeezeRedBlack` and `squeezeVelBuf` were removed. Drop it in a small cleanup PR.

## Notes
- **50r-6c**: `squeezeRedBlack` and `squeezeVelBuf` were removed from `src/gpu/wgsl/fluid/gap.ts`
  and `oldPlateBuilds` in `38w-19c`, so pinning `stepcuts`'s squeeze labels against the kernel
  table should record them as intentionally removed rather than present.
- **38w-19c**: `SQUEEZE_SWEEPS` stays exported in `src/gpu/fluid/constants.ts` solely for
  `scripts/stepcuts.mjs:77`'s baseline control (`rb === 2 * src.SQUEEZE_SWEEPS && vb === 1`).
