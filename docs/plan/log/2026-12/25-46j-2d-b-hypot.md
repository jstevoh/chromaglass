# 46j-2d-b: swap remaining per-frame Math.hypot in PhonePlay and fluid inputs

Ships: 46j-2d-b

Swapped the 3 `Math.hypot` calls in `src/components/phone/PhonePlay.tsx` (pinch span and touch travel on every move) and the 2 calls in `src/gpu/fluid/inputs.ts` (`applyDeltas` hand speed scan and `carryPhase` direction length) to `hypot` (`Math.sqrt(x * x + y * y)`) from `src/lib/hypot.ts`, matching `46j-2d` (`#1803`). Removed `src/components/phone/PhonePlay.tsx` and `src/gpu/fluid/inputs.ts` from `ALLOWED` in `scripts/linthypot.mjs` so neither can regain a `Math.hypot` call.

`src/gpu/uniforms/plateUniforms.ts` does not exist on `main`: the file is `src/gpu/plateUniforms.ts` (split with `src/gpu/plateUniformsParts.ts` in `#1821`), which already has 0 `Math.hypot` calls and no entry in `scripts/linthypot.mjs`. `src/lib/vortexFilaments.ts` was left untouched (`46j-2c`, on hold under `56-1k`).

## Notes
- **46j-2d-b**: `scripts/linthypot.mjs` still lists `src/lib/lens.ts: 6` even though `#1821` lowered it to 0; left untouched here as it sits outside this batch.
- **46j-2d-b**: `npm run phone` ran its 40 pure checks (`ok`), then waited 15+ minutes on the Mac deploy queue (run `51731325257`); stopped per the 15-minute wait rule.
