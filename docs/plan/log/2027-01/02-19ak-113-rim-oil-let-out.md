# A kicked glass no longer packs the oil at a domed dish's rim

Ships: 19ak-113

On the domed dish most looks wear (Plate Shape 0.5), a glass kicked every step packed the oil one cell
inside the rim past full: `npm run oilkept` line 2 read 1.1218 at cell 208,227 on Metal (Antigravity's
reading, PR 2826) and 1.1217 at the same cell on the cloud's software GPU, against a limit of 1.05.

**Cause.** Read step by step, the water crossing that cell's faces matched its gap's change to 0.0000 of
a gap, so the pressure solve was not packing it. The carry was. The faces behind the cell brought oil in
at 1.03 to 1.10 of the liquid crossing (the cells inside stand a little over full under a press), while
the rim's two faces let it out at 1 and no more: the bound 53-21m put on them (PR 2397). What was over
full stayed in the last cell before the rim while its gap closed, and the cells behind filled in turn.

**Fix** (`mixVolumed`, `src/gpu/wgsl/fluid.ts`). The rim's bound is the liquid crossing times the share
of the cell it comes from, where that is past 1, which is what any face inside the dish carries. At or
under full the 53-21m bound is unchanged. No oil is made or lost: what one cell gives the other takes.

It has to hold both ways. Mending only the way out passed every line `oilkept` had, but the liquid the
glass draws back as it rises came back at 1 and left its excess in the trough, 1.0989 after one beat on a
dish all of oil. So `oilkept` has a sixth line, one beat pressed and let up, at ask 2's own limit.

| `npm run oilkept`, cloud | before | way out only | both ways (this) |
| --- | --- | --- | --- |
| line 2, largest share (limit 1.05) | 1.1217 at 208,227, FAIL | 1.0253, ok | 1.0253 at 134,9, ok |
| line 6, largest share after a beat (limit 1.05) | 1.1082 in the trough, FAIL | 1.0989 in the trough, FAIL | 1.0210 inside, ok |
| oil kept, worst read | within 0.001% | within 0.001% | within 0.001% |
| lines 1, 3, 4, 5 | ok | ok | ok |

Also in the cloud: `npm run wgsl` builds every pipeline and `npm run pinch` is 6/6 (oil 17940.2 to 17940.2).
`npm run rimhold` is too slow there, so its lenses were run for 30 steps, and its pour for 52, against main:
the lens at the rim keeps 0.999965 of its oil under the light glass and 0.822895 under the standard one on
both, and the pour pushes oil out at 4.284 of what the volume carries against main's 4.281. `npm run foamage`
did not finish there and is not read: its plate inside the rim never passed 1.002, which moves the bound by
0.2% at most. The Mac run that reads both in full is in `docs/plan/needs/53-21m-foamage-step-share.md`.

## Found

- **19ak-113b** (S, open, physics): `oilkept` reads every sixth step. Read every step (a scratch probe),
  a few cells inside the dish still pass 1.05 for one step: 5 cells at step 7, the largest 1.0519 at
  202,229, with the way out mended (26 cells, 1.1253, before it). The cells left over are where the solve's one
  V-cycle a step leaves a residual (up to 0.07 of a gap seen at step 8), not the rim's bound.

## Notes

- **18g-8i** (PR 2305): on its head of 2027-01-02 this line reads 6.35, for a second cause in that PR's
  own rim pressure. That PR keeps this bound when it merges main.
- **53-21m**: its bound stays for every cell at or under full.
