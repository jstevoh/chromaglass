# 59-47b: Lace Mandala laid Saffron Lace's dyes under its own areas

Ships: none

`src/lib/plateAreas.ts` (`plateAreas(presetId, laidFor)`) ignored `laidFor`'s own `PRESET_AREAS` entry (and its origin's) and returned `PRESET_AREAS[presetId]`. `FluidSimulation.layLook` calls `plateAreas(plateLook(look), look)`, which for `lace-mandala` is `plateAreas('saffron-lace', 'lace-mandala')`. So on `main`, `engine/lay.ts` poured liquids and `engine/acts.ts` pressed the bass on Lace Mandala's re-laid areas (lavender at `(0.5, 0.5)`), while `layLook` laid Saffron Lace's dyes (lavender off to the right at `(0.71, 0.48)`, empty water at `(0.5, 0.5)`). As the rig (`kaleidoSpin: -0.006`) and dish (`rotationSpeed: 0.03 rad/s`) rotated past each other, the 22.5° mirror wedge swept off the right-hand lavender pool by about 16 s into plain yellow water with pale lines.

`plateAreas(presetId, laidFor)` now checks `owner = named ?? lookOrigin(laidFor)` in `PRESET_AREAS` before falling back to `presetId`. Checking `named` too keeps looks rebuilt with `lookOpening: 'lace-mandala'` (`npm run lookbuild`, 73 of 73) and saved copies of `lace-mandala` (`npm run savedcopy`, 73 of 73) identical to the built-in. Among all shipped looks, `lace-mandala` is the only one where `plateLook(id) !== id` and `PRESET_AREAS[id]` differs from `PRESET_AREAS[plateLook(id)]`.

Measured on Metal WebGPU at 384×384 (24 s, deterministic 122 BPM groove, seeds 1 and 7):
- Before (`main`, lavender laid at `(0.71, 0.48)`):
  - seed 1: t=16s dark 0%, purple 12%, pale 19%, brown 8%; t=18s 0%/5%/32%/2%; t=20s 0%/0%/40%/0%; t=24s 0%/0%/45%/0%.
  - seed 7: t=16s dark 0%, purple 5%, pale 25%, brown 2%; t=18s 0%/0%/34%/0%; t=20s 0%/0%/39%/0%; t=24s 0%/0%/44%/0%.
- After (`plateAreas` fix, `centerDye(0.5,0.5)=0.658`, `rightDye(0.71,0.48)=0.000`):
  - seed 1: t=16s dark 2%, purple 12%, pale 19%, brown 8%; t=18s 2%/16%/25%/7%; t=20s 3%/17%/26%/5%; t=24s 4%/21%/27%/5%.
  - seed 7: t=16s dark 0%, purple 10%, pale 19%, brown 4%; t=18s 0%/17%/21%/6%; t=20s 0%/21%/20%/6%; t=24s 2%/23%/24%/7%.

No soap was dropped at the middle, so no dark green blob grows. `npm run kindlooks` (23/23), `npm run plate` (53/53), `npm run opening`, `npm run lookbuild` (73/73), `npm run savedcopy`, `npm run areacords` (42/42), `npm run drumplaces`, `npm run kickbloom` (8/8), and `npm run kickpalm` all pass.

## Notes
- **59-47b**: kept open pending a Mac app re-film to confirm whether the remaining 4–12 s pre-tear phase (before `clearFilm` opens holes over the central lavender wash) still needs work. Owed: a check in `scripts/kindlooks.mjs` (or `scripts/plate.mjs`) asserting `plateAreas(plateLook('lace-mandala'), 'lace-mandala') === PRESET_AREAS['lace-mandala']`, and a redraw of `public/looks/lace-mandala.webp`.
