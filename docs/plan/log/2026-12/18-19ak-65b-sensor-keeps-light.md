# 19ak-65b: the Physical sensor keeps the light it is given

Ships: 19ak-65b

lab16's glare veil line (`glarelight`) and lab38's "the light is kept" line (`irisbokeh`) went
red at 52-10's sensor (#1683). Bisected on SwiftShader: with `camera.ts` from before #1683 both
pass, at #1683 both fail; #1686 (scripts) and #1687 did not need testing. The cause: #1683 held
black with a 3 e⁻ pedestal and an sRGB-style toe applied in light, `pow(12.92 (raw − bp), 2.2)`
under about 0.01 of the lamp. That is not the identity: it took 62% of the light at 0.005 of the
lamp and all of it under the pedestal, so the lens's dim tails lost their light.

Now the sensor draws the same Poisson count and read noise, and where the light is under three
sigmas of its own noise (about 11 e⁻, 0.0018 of the lamp) the noise about the light is scaled to
three sigmas: zero mean at every level, and a black pixel stays black (`SENSOR_BLACK_E`,
`SENSOR_TOE_SLOPE` and `sensorToeX` gone, `SENSOR_FLOOR_SIGMAS` 3 new). SwiftShader, before → after:

- `glarelight` 4/5 → 5/5: veil share past 0.05 Classic 28.33% / Standard 23.90% → 40.57% / 36.82%,
  past 0.12 10.22% / 7.25% → 24.90% / 21.86% (before #1683: 40.48 / 36.65, 24.85 / 21.77).
- `irisbokeh` 3/4 → 4/4: defocused dot 7.134 → 7.932 against 8.048 (−11.4% → −1.4%, bar 5%).
- `sensornoise` 4/4 both: a 1.66e-4, b −2.0e-8 ± 8.3e-8, worst level 2.2% off, S^1.00.
- `thinlens` 6/6 both (black between dots 2 on main); `hdr` 12/14 both, the same two lines
  owed by 52-10 (docs/plan/needs/52-10-checks.md).

## Found
- **19ak-65b** (S, shipped): the glarelight veil and irisbokeh light-kept reds, from 52-10's
  toe in light; the sensor's noise is now held about the light instead (above).
- **19ak-65c** (S, open): the sensor's dim-light noise is scaled using the light the pixel
  received, which a real sensor does not know; it stands in for a camera's black clip and shadow
  noise reduction. Replace it with a real black-level pipeline that keeps the light's total
  where the light is still read (glare, bloom, defocus, the stock) and clips only at the
  display's encode, with `glarelight`, `irisbokeh`, `thinlens` and the owed black-slide line
  all held.

## Notes
- **52-10**: a pointwise curve on the noisy count cannot both crush black and keep the mean at
  every level (the Poisson family is complete), so a toe in light always costs the dim tails;
  the plan's "linear toe and a black point" belongs in the display's encode, not in light.
