# 47n-8: tank dye glow summed in linear light through the shoulder

Ships: 47n-8

`src/gpu/tankDraw.ts` previously painted `0.35 * e^2` of white in display space onto the dye colour before scaling by `D.glow`, washing out the dye's hue at every exposure (RS-31). Now `D.colour` is decoded to linear light (`pow(colour, 2.2)`), the base fluorescence `e = 1 - exp(-3 * d)` and dense-core radiance `0.35 * e^2` are summed in the dye's own linear light and scaled by `D.glow`, and the sum passes through the camera tone curve (`tankToneCurve`, matching `src/gpu/wgsl/physicalLight.ts`'s `toneCurve` with `TONE_KNEE = 0.5` and `TONE_WHITE = 8`) before display encoding.

At a dense pixel (`d = 1.0`, default `tankHue = 205`) at `glow = 0.25`, main read OKLCH `C/L = 0.2082` (`73.93%` of the dye's `0.2816`, display `(max - min) / max = 0.7504`, linear `0.9528`); on this branch, linear `lit` stays under `TONE_KNEE` so chroma is `100.00%` of the dye's (`0.000%` difference across hues 0–300°, OKLCH `C/L = 0.2816`, linear `(max - min) / max = 1.0000`). At `glow = 1.0`, the dense core rolls off through the shoulder (`[0.125, 0.535, 0.906]` vs main's `[0.316, 0.870, 1.000]`, OKLCH `C/L = 0.2713` vs `0.1518`).

## Notes
- **47n-8**: `docs/plan/needs/47n-8-tankglow-chroma.md` records the owed check line (`tank, chroma at glow 0.25 within 5% of the dye's`).
