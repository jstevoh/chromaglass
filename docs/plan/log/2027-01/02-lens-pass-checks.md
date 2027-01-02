# Red checks for the lens pass: kept, half size at 4K, no plate under a lens that hides it

Ships: none

The review of the week of 2026-12-27 read three costs in the Physics Lens pass, each of which lands on a projector in the middle of a show. Each is now a line of one check on main, `npm run lenspass`, held as owed, so the fixes can be handed over as one buildable brief. Checks only: nothing in `src/` changes.

**How it reads them.** The app's own painter draws real frames in the lab (`scripts/lenspass-entry.ts`) with a watch on the device, and the lines count what each frame compiled, made, sent over and drew, and how wide. No line is a time, because software WebGPU has no pass times worth reading.

**What it found on main.**

- **34a-rev-3, lines `kept` and `own`.** The render-ahead work (19ak-30h) already covers the larger half: a built-in lens that comes back compiles nothing. What is left is its 256 by 256 noise picture, worked out on the page's own thread and sent over again at each return, and a person's own cartridge, which compiles again from the same text and leaves the plate bare on its first frame.
- **34a-rev-5, line `half`.** At 3840 by 2160 every lens is shaded at 3840 by 2160, four times what it shades at 1080p.
- **34a-rev-6, line `noplate`.** Fractal Tunnel at full strength covers the plate and never reads it, and the plate's whole display is drawn under it. It is the only lens of the eleven that does not read the plate, found by drawing each over two different plates.

Main: 12 passed, 0 failed, 4 owed. With a trial fix of all three, not in this pull request: 16 passed.

**Half size can be met.** The trial draws the lens at half the width and height and puts the plate's own fine detail back at the share the lens lets through. Whole against half at 4K, in tiles of 8 pixels, of 255 (mean, and what 99% of the tiles are within):

| Lens | Mean | 99% within |
|---|---|---|
| Rheoscopic mica | 0.2 | 1.3 |
| Elastic turbulence | 0.1 | 0.6 |
| The other eight | 0.0 | 0.1 |
| Fractal Tunnel | 4.1 | 11.2 |

The bars are a mean of 1 and 4 for the lenses, 6 and 16 for the tunnel, whose far end is finer than a pixel at either size. A checkerboard one pixel fine, under a lens at half strength, keeps all its contrast. Two wrong ways are stopped: telling the shader the half size is the picture's own (mica 7.1 and 32, because its step across the liquid is counted in the picture's pixels), and letting a lens that keeps its last frame keep one without the plate mixed in (sonoluminescence 7.7 and 8).

**What the twelve lines that hold today are for.** They stop a fix that is too eager. The plate is drawn while the tunnel is still being built, below full strength, under a cartridge of a person's own, and wherever slit-scan, feedback or the tape remembers it. The first trial fix failed there: it hid the plate when a cord played feedback from a dial at 0, which the loop records for. The liquid's own passes run under a hidden plate, a lens that is off holds no last frame, a changed cartridge is compiled and a wrong one says so each time, and the GPU refuses nothing.

## Notes

- **34a-rev-3**: red check `npm run lenspass`, lines `kept` and `own`. The built-in lenses' shaders are done (19ak-30h); the noise and a person's own cartridge are left. Buildable.
- **34a-rev-5**: red check `npm run lenspass`, line `half`. Whole at 1920 wide and under, half above it. The fix exports `lensSizeTest = { whole: false }` from `src/gpu/cartridgePass.ts` so the check can take both pictures. Buildable; the time it saves is a MacBook Pro reading (`docs/plan/needs/34a-rev-lens-pass.md`).
- **34a-rev-6**: red check `npm run lenspass`, line `noplate`. Only Fractal Tunnel qualifies today. Buildable.
