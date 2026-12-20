Ships: 53-24a

Ships **53-24 (the reference)**: `npm run mitsubaref` (`scripts/mitsubaref.mjs` and `scripts/mitsubaref/scene.py`) renders one fixed Classic lab frame (`seed=1`, `steps=60`, `256x256`, `Light = Physical`, `camera = 1`) on WebGPU via `scripts/lab.mjs`, exports the free-surface height `h`, per-channel Beer-Lambert dye absorption coefficient `sigma`, and linear-light `lab.scene()` frame, and renders the matching optical stack in Mitsuba 3 (`scalar_spectral` CPU, `256x256`, `256` samples): two 2 mm BK7 glass slabs (`n = 1.5168`), the 2 mm water cavity (`n = 1.333`), the oil heightfield mesh (`n = 1.47`) built from `h`, the normalized 5500 K Planck `irregular` area emitter from `src/lib/filmTable.ts`, and the `50 mm f/4` thin-lens camera (`36 mm` sensor framing `1 / 1.5` of the `0.2 m` dish).

To keep Mitsuba's `scalar_spectral` path tracer accurate on saturated magenta/cyan dyes, each RGB absorption band renders with a single-channel `gridvolume` (`sigma_R`, `sigma_G`, `sigma_B`) and combines channel outputs (`R` from pass 0, `G` from pass 1, `B` from pass 2), avoiding Mitsuba's `srgb_to_spectrum` collapsing high-saturation `sigma` voxels to black. Two identical CPU runs under `maclock` produced identical numbers (`render=48.90s` and `38.12s`, within the 10-minute cap): `mean exposure` `0.138598` (ours) vs `0.323429` (Mitsuba), `99.9th percentile highlight` `0.471254` vs `0.940850`, `caustic contrast (std/mean)` `0.583103` vs `0.667147`, `per-pixel rel diff median` `0.471486`, `p95` `0.846479`. Zeroing the dye (`--no-dye`) raised Mitsuba's `mean exposure` to `1.034557` (`render=9.61s`), confirming the dye medium strongly drives the reference output.

## Found

- **53-24a** (S): Ship the Mitsuba 3 linear-light reference tool (`53-24` part 0) and record the baseline optical gaps between `lab.scene()` and the physical render on Classic (`seed=1`):
  - **Mean exposure & lamp throw** (`0.138598` ours vs `0.323429` Mitsuba; `per-pixel rel diff median = 0.471486`, `p95 = 0.846479`): ours is ~`2.33x` darker overall (`[0.4835, 0.0435, 0.0652]` vs `[0.8469, 0.1798, 0.2046]`), with stronger off-axis falloff across the dish while Mitsuba's `0.22 m` disk lamp stays near-uniform (`exposure as a meter`, `light past the lamp`).
  - **99.9th percentile highlight & glare** (`0.471254` ours vs `0.940850` Mitsuba): refracted caustic peaks reach `2.0x` higher linear radiance in Mitsuba (`caustics`, `glare`).
  - **Caustic contrast inside liquid** (`0.583103` ours vs `0.667147` Mitsuba): full multi-interface glass/water/oil refraction sharpens bright filaments and meniscus shadows compared to ours.
  - **Remaining parts not yet modeled in this single-index baseline**: `lens and iris`, `grain`, `lights as objects`, and `dispersion` (glass/water/oil indices are pinned at d-line scalar values in the baseline reference).

## Notes

- **52-10**: `scripts/mitsubaref.mjs` reads linear-light `lab.scene()` (`lightModel = 1`, `camera = 1`) along with `52-8` `lab.surfaceHeight()` and `52-9` physical dye absorbances (`2.2 * DYE_PATH / gapMetres`), pairing `52-2b`/`52-2c` optical indices with the `52-4` (`50 mm f/4`) thin-lens camera framing.
- **53-24a**: Existing `src/` shaders, checks, and `PLAN.md` stay untouched (no phone change: developer tool). Python 3.9–3.14 works with `pip install mitsuba numpy`; `MITSUBA_PYTHON` overrides Python discovery when system `python3` lacks `mitsuba`.
