# 38l-3: the rhythm sheet's suction reads the plate's own gap

Ships: 38l-3

`RhythmSheet.step` (`src/lib/sheet.ts`) and `applySprungSheetHold` (`src/lib/sheetHold.ts`)
previously computed Stefan's suction share `(1 − s)^((h/h_s)³)` at `rest − w/G`, ignoring any
hand press, bass press, or bubble sharing the same cells. On the GPU, `squeezeUpdate` runs
the spring on the plate's actual thinner film, so the sheet lifted its dent at the shallower
film's pace (over 7× faster at `gap = 0.0126` vs `rest − d_sheet` on a flat plate).

Added `computeOtherDent` and optional `otherL` bilinear sampling in `src/lib/sheetHold.ts`
(covering both held and unheld branches), clamping negative differences to zero so a
floor-clamped dome (`owed > 0`) never invents an opening past rest. Extended
`RhythmSheet.step` with optional `plateGap` and `gapHeld` arguments (plus allocation-free
`copyHeldInto`) so suction reads `rest − other − now/G` on `L × L` and
`restN − other(u, v) − w/G` on the sheet's own nodes, leaving callers without `plateGap`
unchanged.

Added lazy async gap readback (`readGapAsync`, `rbGapView`, `rbGapIssued`, `rbGapLanded`,
`setGapIssueHook`) on `WebGPUFluid` (`src/gpu/fluid/reads.ts`, optional on `PlateSolver` in
`src/gpu/solverTypes.ts`), reusing `downsample` and `readTarget` inside `frameRider` only
while the rhythm sheet is live (zero extra work when idle). Added `src/sim/sheetGapSync.ts`
(keeping `src/sim/fluidSimulation.ts` below its base byte count) to pair each async gap
readback with a 4-slot ring of the matching `held` snapshot and `plateCurve` captured at
encode time, preventing frame latency from creating phantom hand dents. Added
`scripts/sheetgap.mjs` and `scripts/sheetgap-entry.ts` (`npm run sheetgap`) without
modifying any existing check.

Measured before on `main` (`npm run sheetgap`): `0/4 checks passed`. Flat plate
`gap1=0.0226` and `gap2=0.0126` both read `2.022e-1` (ratio `1.0000` vs `0.1734`); domed
plate `-0.25` off-centre `(0.37, 0.58)` `gap1=0.0181` and `gap2=0.0101` both read `2.014e-1`
(ratio `1.0000` vs `0.1747`); held finger + overlapping dent `gap1=0.0234` and `gap2=0.0135`
both read `2.881e-1` (ratio `1.0000` vs `0.1921`).

Measured after (`npm run sheetgap`): `7/7 checks passed`. Flat plate `gap1=0.0226` `1.593e-1`
(law `1.593e-1`), `gap2=0.0126` `2.763e-2` (law `2.763e-2`), ratio `0.1734` vs `0.1734`, node
ratio `0.1805` vs `0.1805`; domed plate `gap1=0.0181` `1.608e-1`, `gap2=0.0101` `2.809e-2`,
ratio `0.1747` vs `0.1747`, node ratio `0.1783` vs `0.1783`; held finger + overlapping dent
`gap1=0.0234` `1.776e-1`, `gap2=0.0135` `3.411e-2`, ratio `0.1921` vs `0.1921`; lab WebGPU
`readGapAsync` `worst=0.00e+0`; lab WebGPU two hand-pressed gaps `gap1=0.0216`
`sheet=1.396e-1 gpu=1.396e-1 law=1.396e-1` (shortcut `1.999e-1`), `gap2=0.0127`
`sheet=2.808e-2 gpu=2.808e-2 law=2.808e-2` (shortcut `1.999e-1`), ratio `0.2011` vs `0.2011`,
node ratio `0.1997` vs `0.2011`; lagged async readback `worst=1.16e-10 peak=1.15e-3`. Also:
`npm run sheet` `23/23 ok`, `npm run stefan` `5/5 checks passed`, `npm run framereads`
`32/32 checks passed`, `npm run sizes` `all passed`, `npm run lint` exit `0`, `npm run build`
`built in 5.54s`.

## Notes
- **38l-3**: registering `npm run sheetgap` in `scripts/checks.json` (shard `open`) is left
  for the manifest owner so this PR changes no existing check file; `src/gpu/fluid/reads.ts`
  and `src/lib/sheet.ts` remain above the 40 KB warning (well under 100 KB), with new code
  placed in `src/lib/sheetHold.ts` and `src/sim/sheetGapSync.ts`.
