# 54i-3e: single-pass ear bins and incremental 15-frame median

Ships: 54i-3e

Kept `AudioFeatures.update` bit-for-bit aligned on every onset, beat, and detector reading while cutting its cloud-node median hop cost from 135 µs at 48 kHz / 135 µs at 44.1 kHz (against an earlier ~172 / ~176 µs main reading) down to 81 µs at 48 kHz (1.5% of the 5.33 ms hop) and 80 µs at 44.1 kHz (1.4% of the 5.80 ms hop), with `npm run eargc` steady at 7.45 KB an update and 1.06 KB a frame for the seventeen detectors.

The work lives in [src/lib/audioFeatures.ts](src/lib/audioFeatures.ts) and a new helper module [src/lib/audioFeaturesBins.ts](src/lib/audioFeaturesBins.ts):
- `MedianSpectrum15` keeps the 15-frame circular ring plus a per-bin sorted column in contiguous `Float64Array`s and caches `Math.exp(med * LN10_10)` per bin, skipping work on unchanged bins and avoiding per-hop median arrays or full linear-power re-exponentiation.
- `RegionBinLayout` precomputes contiguous bin spans (`[regionStart[r], regionEnd[r]]`), `minOdf` thresholds, tonal/fresh masks, and reused `binPow` / `binRise` / `binFresh` buffers per `(sampleRate, fftSize, binCount)`, converting non-tonal above-floor bins from dB to power once per hop via `Math.exp(x * LN10_10)` and summing each region sequentially in a single pass with scalar unboxed accumulators (`Float64Array` `FACC`) so V8 avoids per-bin `HeapNumber` boxing.
- Removed remaining per-hop allocations in `AudioFeatures.update` (scalar cache keys instead of template strings, module-level accumulator array instead of `owns` closure, static 17-key `onsets` literal instead of incremental object growth).

## Found

- **54i-3f** `ChromaEar.push` (`src/lib/chroma.ts`): the next ~10% slice of CPU samples in `onsettime` (28-note harmonic-comb summation per hop in `AudioFeatures.update`), alongside analyser FFT/windowing; left untouched inside `54i-3e` territory.

## Notes

- **54i-3e** Mac Air node reading is owed in `docs/plan/needs/54i-3e-onsettime-mac.md` (`54i-3c` measured 75 µs / 76 µs on the Air in `docs/plan/log/2026-12/18-air-readings-batch.md`); check bar tightening (`onsettime` hop bar 200 µs / 0.04 of hop) is tracked in `docs/plan/needs/54i-3e-onsettime-bar.md`.
- **54i-3b** Phone worklet timing still waits on `onsettime -- --app` WebKit half; phone and desk share the worklet, so no phone UI files changed.
