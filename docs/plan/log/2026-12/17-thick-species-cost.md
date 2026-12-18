# 19ak-64 d: why the thick species cost line is red on every Mac since 12-10

Ships: none

`npm run thick`'s timing line, "the species riding the colour's carry costs under three quarters
of carrying it alone" (scripts/thick.mjs, bar `speciesShare` in scripts/macbars.mjs, 0.75; 0.95 on
the MacBook Pro), has read red on the Air on every run since 12-10. Dated with `npm run culprit`
and the per-deploy logs back to 11-29, it is one merge on every Mac, and no bug:

- **#1411 (d53c511, 12-10, 53-11: third-order PPM reconstruction for the dye and heat carries).**
  It is the only commit between the last deploy that read the old cost and the first that read
  the new one. Every face's flux now reconstructs with PPM (two more loads and about forty vec4
  operations per face per field), so every carry got 35 to 50% dearer, and all of that is work
  done per field.
- **What the fused pass shares is no longer worth much.** `KERNELS.bodyAdvectPairSub`
  (src/gpu/wgsl/fluid.ts) moves the colour and the species through the same faces in one pass.
  What it saves is the per-face part: the Courant number and the donor's outShare, once for both
  fields. Since #1137 (11-28) those come from prebuilt faces and are cheap; since #1411 the
  per-field part dominates. So the pair costs about what the two carries cost apart.

Per deploy, at 768² in 15 substeps (alone / colour's carry / pair, ms a step, then the share):

| Runner | Through 12-10 | From 12-11 |
|---|---|---|
| Air | 5.1–6.4 / 5.0–6.2 / 8.7–11.5, 0.74–0.83 | 7.64 / 7.48 / 15.15, 1.00 |
| CI's own Mac | about 12.1 alone, 20.8 pair, 0.68–0.76 | 16–17 alone, 33–34.5 pair, 1.00–1.10 |
| MacBook Pro | 0.85 | 0.93–0.94 (bar 0.95) |

The cloud (SwiftShader, 256², 5 substeps) shows the same move: ec32f44 (just before #1411) alone
88.44, colour 86.78, pair 153.16, share 0.75; debb9ce alone 156.4, colour 152.84, pair 287.95,
share 0.86. The line "moves both exactly as carried apart" stays ok both ways (3.58e-7), so the
pair is still faithful; it is only no longer cheaper. For the Air to pass at 0.75 the pair would
have to fall to about 13.2 ms (from 15.15), 13% off a pass whose work is now nearly all per field.

The bar and its input are the owner's to change (docs/plan/needs/19ak-64d-thick-species-share.md).

## Found
- **19ak-64d-1** (S, open, needs the owner): the fused colour+species carry no longer saves time
  since PPM (#1411). Either the bar follows the new cost (the pair's real saving is now the second
  dispatch and the per-face scalars, a few percent), or the species goes back to riding its own
  carry and the fused kernel is retired, or a pair kernel is written that shares the per-field
  loads too (see Notes for the one tried). Not touched here: never the bar without the owner.

## Notes
- **19ak-64**: d explained; the red is a real cost change, not a regression in the pair kernel.
- **19ak-64d-1** tried and dropped: a workgroup tile (14×14 texels with a halo of 3, one load per texel per
  field, barriers) for both fields. Bit-faithful (the exactness line 3.58e-7 both fields), but the
  pair read 711 ms on SwiftShader against 288 (share 3.50): barriers and workgroup memory are slow
  there, so the cloud cannot judge it; only a Metal run could. Not shipped.
- **19ak-64d-1** the cloud's software timing tracked the Air before (0.75 against 0.74–0.83) and after (0.86
  against 1.00) only loosely: a candidate that wins in software still needs the Air's reading.
