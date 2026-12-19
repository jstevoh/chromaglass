# Trim per-frame CPU in the ear and the bubbles (54i-3f, 46j-2d, 46j-4b)

Ships: 54i-3f, 46j-2d, 46j-4b

The ear's chroma (`ChromaEar.push`, `src/lib/chroma.ts`) sorted every bin's last ~0.4 s of frames on every push to take a median: the next ~10% of the ear's CPU after 54i-3e. It now keeps each bin's frames as a sorted column and moves one value out and one in per push by bisection, rebuilding only when the clock steps back or a NaN arrives. The median does not depend on order, so the profile is bit for bit the old one: `npm run eargc` pushes twelve streams (worklet hop, 30 fps, jitter, clock back, NaN bins, NaN time, ties, reset, rate change, a gap, -Inf bins, signed zeros) into it and into the old sort and finds 0 of 5018 outputs differ; a lower-middle median is told apart (2243). A new counter, `ChromaEar.rebuilds`, shows the columns serve every steady stream with no full sort (0) while the clock-back, NaN-bin and NaN-time streams take one (11, 64, 1). A push went 67.4 → 11.1 µs (71.9 → 14.0 µs at 44.1k), its share of the ear's CPU samples 11.6% → 2.5%, a 48k hop ~108 → ~89 µs median; `npm run onsettime` 15/15 with every onset time the same.

46j-2d swapped 59 per-frame `Math.hypot` calls in 35 files for `hypot` from `src/lib/hypot.ts` (V8's allocates ~80 B a call); `scripts/linthypot.mjs`'s table went from 100 calls in 56 files to 41 in 21.

46j-4b: `stepBubbleMotions` asked TurboFan for 902 bytes of callees (978 when a bubble splits) against its 920-byte cumulative budget, so a little less room and one helper was left out and allocated: 40 B a bubble a step at a budget of 900, 27 or 106 B at 800 (which helper varies by run). Writing its six lengths as `Math.sqrt` (an intrinsic, costs nothing) and hoisting `stretchOf(SPLIT_D)` brings it to 722 bytes: 1.0 B at 920, 850 and 800, the same trajectory. `npm run eargc` now runs the busy field alone at a budget of 800 (bar 20 B; the old code reads 27 or 106 and fails) and at 300 as a control (167 B).

## Found
- **46j-2d-b**: four files keep per-frame `Math.hypot` because an open PR owns them: `src/components/phone/PhonePlay.tsx` (#1764), `src/gpu/fluid/inputs.ts` (#1671), `src/lib/vortexFilaments.ts` (#1778), `src/gpu/uniforms/plateUniforms.ts` (#1712). Swap them once those merge; the linthypot table holds them.
- **46j-4c**: `commit` in `stepBubbleMerges` is still not inlined; it runs once a merge, not per bubble, so it was left.

## Notes
- **54i-3f**: the ±0 sign of a column's median can differ from the old sort's when both middles are 0 and −0; the twelve outputs are identical (`Object.is`) on every stream, a stream of nothing but 0, −0 and −1 dB included.
- **46j-2d**: files loaded straight by node harnesses (`--experimental-strip-types`) import `hypot.ts` with its extension; bundled-only files keep bare imports like their neighbours.
