# 54i-13d: known-answer JSON fixtures for the JS ear

Ships: 54i-13d

Added `scripts/earfixtures.mjs` (with `--write` and default bit-for-bit self-test modes), six compact JSON fixtures under `scripts/fixtures/ear/`, the `earfixtures` script in `package.json`, and its manifest entry in `scripts/checks.json` beside `eargc` in the `sound` shard.

The script runs the worklet's own `EarHopReader` (`src/lib/earHopReader.ts`) in 128-sample blocks at 48 kHz (1024-point FFT, 256-sample hop, lag 3), wrapping `reader.features.update` to record every hop's 8 bands, all 17 `SOURCE_NAMES` flux (`odf`) values, 12-class `chroma` on every `lag`-th slow-update hop, and sparse onset entries (`[hop, sourceIndex_or_neg1_for_beat, strength, at]`), plus `ChromaEar` directly on `scripts/eargcchroma.mjs`'s `worklet hop` spectrum stream. Each fixture stores its `seed` and `recipe` rather than raw audio, round-trips IEEE-754 doubles with full precision (rejecting `-0`), and stays under 100 KB (`npm run sizes`'s per-file limit, well below the 200 KB brief cap):

- `kick-hats.json` (1.8 s, 337 hops, 73 onsets, 113 chroma rows, 96,447 B) — `scripts/eargc.mjs` 120 bpm kick with noise hats and floor, seed 29
- `held-chord.json` (1.4 s, 262 hops, 13 onsets, 88 chroma rows, 93,276 B) — held A-minor triad across octaves 4–6, seed 1
- `sine-sweep.json` (2.2 s, 412 hops, 16 onsets, 138 chroma rows, 93,237 B) — log sweep 40 Hz to 16 kHz, seed 2
- `white-noise.json` (1.0 s, 187 hops, 12 onsets, 63 chroma rows, 94,146 B) — mulberry32 white noise, seed 42
- `silence-hit.json` (3.5 s, 656 hops, 17 onsets, 219 chroma rows, 91,001 B) — 0.6 s silence, kick at 0.6 s, `onsettime.mjs` high-passed hat at 1.1 s, silence tail, seed 7
- `chroma-worklet-hop.json` (375 frames, 90,669 B) — `scripts/eargcchroma.mjs` `worklet hop` stream, seed 5

## Notes
- **54i-13**: For 54i-13b, compare Swift's `EarHopReader` / `AudioFeatures` / `ChromaEar` output against `scripts/fixtures/ear/*.json`. Durations of `kick-hats` (1.8 s), `held-chord` (1.4 s), `sine-sweep` (2.2 s), `white-noise` (1.0 s), and `silence-hit` (3.5 s) are sized so every file keeps full-precision doubles for bands, all 17 flux values, slow-hop chroma, and onsets strictly under `npm run sizes`'s 100 KB limit as plain JSON (5 s of `white-noise` with 17 flux values exceeds 400 KB in full-precision JSON). `silence-hit` uses `scripts/onsettime.mjs`'s second-difference high-passed hat so the `hats` onset detector is exercised alongside `kick` and `snare`.
- **54i-13d**: `-0` cannot round-trip through JSON (`Object.is(-0, 0)` is false); `scripts/earfixtures.mjs --write` rejects any `-0` value, and all six streams have zero. `reader.features.odf` is read at runtime (private in TypeScript) inside the `features.update` wrapper so no flux math is copied and no file under `src/` is touched.
