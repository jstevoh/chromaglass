# 47n-8: tank draw chroma check line
Need: check
Item: 47n-8
Waits: Claude check pass (check line owed: tank, chroma at glow 0.25 within 5% of the dye's)
Added: 2026-12-19

check line owed: tank, chroma at glow 0.25 within 5% of the dye's (`scripts/tankgpu.mjs` or `scripts/tank.mjs` drawing `src/gpu/tankDraw.ts` at `tank = 0.25`, measuring a dense pixel's chroma — e.g. linear `(max - min) / max` or OKLCH `C/L` — against `D.colour` within 5%, failing on the old `0.35 * e^2` white wash).
