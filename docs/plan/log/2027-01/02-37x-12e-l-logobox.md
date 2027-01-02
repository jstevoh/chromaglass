# 37x-12e-l (Logo Reveal): inks and sharp mark share one box

Ships: none

`logoRevealInks` (`src/lib/logoReveal.ts`) and `seedPourLogo` (`src/lib/pourMapBridge.ts`) now both ask `fitLogoBox` in `src/lib/pourMapBridge.ts`, clamping width to `[LOGO_BOX_MIN_W, LOGO_BOX_MAX_W]` (`[0.18, 0.68]`) and height to `LOGO_BOX_MAX_H` (`0.54`). Previously `logoRevealInks` clamped width to `[0.1, 0.88]` with no height cap, so a square logo laid inks 0.56 square under a 0.54 sharp mark and a 1:2 tall logo ran off the plate (`0.56 by 1.00`) over a `0.27 by 0.54` sharp mark. Wide wordmarks wider than about 1.04:1 hit the width limit first and land unchanged. `logoRevealInks` keeps its signature and returned `box`.

- `src/lib/pourMapBridge.ts` exports `LOGO_BOX_MIN_W`, `LOGO_BOX_MAX_W`, `LOGO_BOX_MAX_H`, and `fitLogoBox`, documented in `src/lib/README.md`.
- Updated the two stale fixed-box (`0.19..0.81`, `0.31..0.69`) comments in `src/gpu/wgsl/splat.ts` (above `pourImage`) and `scripts/enginehelper-pictures.mjs` (128×64 2:1 still fitted to x `0.19..0.81`, y `0.345..0.655`, rows `4.3..11.7` at `1.5×` draw).
- `scripts/checks.json` drops `--owed=logobox` from `npm run pouredge`'s run line.

Measured (`npm run pouredge -- --owed=logobox` before → `npm run pouredge` after):
- `logobox`: `2:1: 0.3 cells apart; 1:1: 2.9 cells apart; 1:2: 58.9 cells apart` (`18 passed, 0 failed, 1 owed`) → `2:1: 0.3 cells apart; 1:1: 0.1 cells apart; 1:2: 0.4 cells apart` (`19 passed, 0 failed`).

## Notes
- **37x-12e**: the Logo Reveal half of 37x-12e-l (`logobox`) is built here: `fitLogoBox` (`LOGO_BOX_MIN_W = 0.18`, `LOGO_BOX_MAX_W = 0.68`, `LOGO_BOX_MAX_H = 0.54`) in `src/lib/pourMapBridge.ts` is shared by `logoRevealInks` and `seedPourLogo`, keeping a wide wordmark unchanged and bringing 1:1 (`2.9 → 0.1` cells) and 1:2 (`58.9 → 0.4` cells) within the 1-cell bar. `scripts/checks.json` now runs plain `npm run pouredge`.
