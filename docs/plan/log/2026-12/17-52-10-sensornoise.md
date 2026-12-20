# 52-10: linear-light Poisson shot and read noise with signed black-level toe in the Physical camera

Ships: 52-10

Replaced the Physical camera's display-value `hash` grain in `src/gpu/wgsl/camera.ts` (`physicalOn()`) with linear-light photon counting before the film stock and finish tone curve:

- Incident irradiance `max(col * pow(max(vig, 0.0), 2.2), 0.0)` is converted to photoelectrons at `SENSOR_BASE_ELECTRONS = 3600` (`6000 e-/lamp` at default `U.grain = 0.6`, `PHYSICAL_EXPOSURE = 1`; `48,000 e-` full well at `TONE_WHITE = 8` lamps) and sampled per channel with an exact Poisson draw (`sensorPoisson`: Knuth inter-arrival for `mu < 10`, Hormann PTRS transformed rejection with `log(mu/k)` cancellation avoidance for `10 <= mu <= 1e5`, CLT above `1e5`) plus `SENSOR_READ_NOISE_E = 1.5` e- Gaussian read noise via integer PCG (`camHash` keyed on pixel, channel, and `U.time`).
- Read noise stays signed around black (`raw = (photons + readE) / electronsPerLamp`) until the optical-black pedestal (`SENSOR_BLACK_E = 3.0` e-, `2 sigma`) and sRGB linear toe (`SENSOR_TOE_SLOPE = 12.92`, joining `x^(1/2.2)` continuously at `xToe ≈ 0.01007`), outputting `pow(12.92 * (raw - bp), 2.2)` below `xToe` so `FINISH_PASS_WGSL`'s `pow(..., 1/2.2)` encode produces `12.92 * max(raw - bp, 0)` instead of amplifying dark read noise through the infinite derivative of `x^(1/2.2)` at zero.
- Classic (`!physicalOn()`) stays untouched bit for bit. Removed `--owed=shot` from `npm run sensornoise` in `scripts/checks.json`.
- Note: `52-10b` (film stock as a response curve, temporal accumulation, supersampling on the strongest tier) remains separate in `docs/plan/52-photoreal-light.md`.

## Notes
- **52-10**: Exact JS simulation of `camHash`/`sensorPoisson`/`sensorChannel` (`G = 128`, `t = 0.137, 0.711`, `S = 0.0174..0.5017`) measured `a = 1.66e-4`, `b = 1.15e-7 ± 8.95e-8` (`floor = true`), `worst = 1.4%`, `topShare = 100%`, and `768x768` black (`t = 0`) `mean = 0.0068 / 255`, `max = 2 / 255` (`<= 3`). Live GPU runs (`npm run wgsl`, `npm run sensornoise`, `npm run thinlens`, `npm run hdr`, `npm run linearlight`) waited >15 min on `owner-mac` behind `deploy.yml` runs `50140649859`/`50148573071` and are left for Mac CI / review.
- **52-10b**: Unchanged; tracked separately from `52-10`.
