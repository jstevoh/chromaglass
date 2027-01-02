# 19ak-a9: the new effects' GPU passes are in the frame's GPU total

Ships: 19ak-a9

The review of the week's merges (2027-01-02, its item A9) read that the passes added that week
begin without `timestampWrites`, so the frame cost the Auto quality governor steers on
(`frameGpuMs`, `src/lib/gpuPasses.ts`) never held them: a look could run the lens, Living Matter
or the photon pass and the governor would still read the plate alone. Counted, it is 22 passes in
five files: the lens's one (`cartridgePass.ts`), Living Matter's eleven (`livingMatterPass.ts`),
the optics' seven (`opticsPass.ts`), the pour map's three (`pourMapPass.ts`) and the nematic
field's two (`nematicPlate.ts`, which runs in the solver's step, not the frame).

Each of those `draw`s, and `NematicPlate.step`, now takes a `PassTiming` (new in `kit.ts`: a label
in, a place in a profiler's query set out) as its last, optional argument and asks it for every
pass it begins. The frame hands the chain the stage's profiler (`postTiming` in
`engine/frame/draw.ts`, made once per frame beside `splatTiming`), the solver hands the nematic
field its own (`fluid/cover.ts`). The optics' two curvature labels became constants, so no string
is built per frame. The stage's profiler went from 32 places to `STAGE_PASS_SLOTS` = 64: the
fullest frame seen now times 17 passes, and a profiler that is full hands out nothing, silently.

The check is new: `npm run posttimed` (`scripts/posttimed.mjs`, lab2, about three minutes). It
loads the real app four times on software WebGPU, watches every pass each command encoder
begins, and asks that the new passes begin, that each writes its two times at places of its own,
that none of their families begins untimed, and that the fullest frame fits the profiler.

| `npm run posttimed` | before | after |
| --- | --- | --- |
| lines | 9 ok, 11 failed | 16 ok, 0 failed |
| Living Matter (slime-veins) | 0 of 10 timed | 10 of 10 |
| Living Matter and optics (frost-garden) | 0 of 14 timed | 14 of 14 |
| the nematic field | 0 of 2 timed | 2 of 2 |
| the pour map | 0 of 3 timed | 3 of 3 |
| timed passes in the fullest frame | 2, of 32 places | 17, of 64 places |

Nothing the plate draws changed: a pass with `timestampWrites` draws what it drew. What these
passes cost cannot be read in the cloud (software WebGPU returns no times); that is the Mac
reading in `docs/plan/needs/19ak-a9-lens-framecost-mbp.md`. Frame totals from before and after
this merge are not comparable on looks that use these effects: the total now holds what it
missed. No phone version is owed: nothing a person sees or touches changed.

## Found
- **19ak-a9** (S, open): the 22 GPU passes the week of 2026-12-27 added (the lens, Living Matter, the optics, the pour map, the nematic field) carry no `timestampWrites`, so the Auto quality governor's GPU total misses them. Time them, with a check.
- **19ak-a9b** (M, open, bug): with the lens on, software WebGPU loses its GPU. Within about a second of the lens's pass being made the device is lost ("WebGPU device lost: destroyed"), the browser logs a `SharedImageBackingFactory` error for the swap chain texture and its GPU process goes down; the app asks for a new device about every ten seconds and loses it again for as long as it was watched (fractal-tunnel, schlieren-plume, a one-line cartridge through `__cgCartridge.load`, and the lens dial turned on late on `classic`). The page never calls `device.destroy()`. Replayed alone on the app's own device without a loss: the wrapped one-line shader's compile and `getCompilationInfo`, the same inside a validation error scope, and the constructor's buffers, textures and writes. So the cause is not found, and no lab or harness in the cloud can draw a lens look: `posttimed`'s lens run is judged on a Mac only (`docs/plan/needs/19ak-a9-lens-on-software-webgpu.md`). Not known to happen on a real GPU. Find it with the lens's draw cut to halves on software WebGPU.
- **19ak-a9d** (S, open, bug): `cartridgePass.ts` starts its compile with `void this.compile(...)`. A compile that throws (a lost device does) is an unhandled rejection, and because `compilingRevision` is already set the pass never tries that revision again: the lens stays off until the look changes. It also holds a device-wide validation error scope open across two awaits, so another pass's validation error in that window is read as the cartridge's. Catch, clear `compilingRevision`, and scope the compile alone.
- **19ak-a9e** (S, open): older passes still begin untimed, so the GPU total misses them too. `posttimed` prints the ones it sees and does not judge them: bead mask, derive 0, pack, downsample dye and downsample vel; by reading, the gels, the effects, the slit scan, the video loop and signal, and the stock pass. Time them the same way (`PassTiming`) and widen `posttimed`'s families.

## Notes
- **19ak-a9**: the lens pass is timed by the same change but no cloud check can see it drawn (19ak-a9b); its line and the frame cost of the two lens looks wait on a Mac (`docs/plan/needs/19ak-a9-lens-on-software-webgpu.md`, `19ak-a9-lens-framecost-mbp.md`).
