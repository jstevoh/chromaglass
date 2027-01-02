# 34a-rev-3, 34a-rev-5, 34a-rev-6: lens pass kept, half size at 4K, hidden plate skipped

Ships: none

Built all three parts of the lens pass cost work in three commits (kept noise and user pipeline cache, half-size built-in lenses above 1920 wide with full-resolution detail restore, and skipping the plate's display pass under full-strength Fractal Tunnel). `Ships:` stays `none` in this draft until the queued GPU checks clear `maclock` and `npm run lenspass` prints `16 passed, 0 failed`, at which point ` -- --owed=kept,own,half,noplate` comes off `scripts/checks.json` and the `Ships:` line names all three IDs.

**34a-rev-3 (`src/gpu/cartridgePass.ts`, `scripts/mutants.json`).** `noiseTex` (256x256) is now created once per `GPUDevice` in a `WeakMap` and not tracked by the pass disposer, so turning a built-in lens off and back on neither regenerates nor re-uploads it. A person's own cartridge pipelines are kept per `GPUDevice` in an 8-entry LRU `Map` keyed by picture format and full WGSL text; validated successes are kept and failed compiles are never cached, so reloading the same valid text draws on the first frame while broken text still fails and reports every time. `post.ts` still disposes the pass when off so `prevFrame` is released. Updated `scripts/mutants.json` `lens-back-compiles-again` `find` text to match `loadOwn()`.

**34a-rev-5 (`src/gpu/cartridgePass.ts`, `src/gpu/lensMix.ts`).** Exported `lensSizeTest = { whole: false }`. Built-in lenses (not own cartridges) shade at `ceil(w/2) x ceil(h/2)` when `w > 1920` while keeping `U.res` full size, keeping the lens mix and `prevFrame` at half size, keeping the label `'cartridge'`, and releasing `halfTex` on resize, fallback to whole, or dispose. Added `WebGPULensMix` (`'cartridge mix'`, timed via `PassTiming`) to restore `out = lens + (1 - mix) * (plate - plateAsTheLensSawIt)` from the same four half-size texels and bilinear weights using the lens pass's linear sampler, in linear light (`pow` 2.2 in, 1/2.2 out) for rebuilt lenses under Classic light, clamped at zero, and skipping plate reads when `mix >= 1`.

**34a-rev-6 (`src/gpu/cartridgePass.ts`, `src/gpu/post.ts`, `src/gpu/plate.ts`, `src/engine/frame/draw.ts`).** Added `builtInReady()` and `hasDrawnRevision()` on `WebGPUCartridgePass`, `lensReady()` on `WebGPUPostChain`, and `skipDisplay` on `WebGPUPlate`. Only Fractal Tunnel (lens type 10) qualifies; the other ten read the plate. Only the display pass (and `drawRings`) is skipped; pack, derive, surface, caustics and other pre-display passes still run. The plate stays drawn when the tunnel is not yet drawn, when mix is below 1, when an own cartridge or camera is active, or when slit-scan, feedback, tape, glitch, colorizer, raster, `postTest`, or a cord into any of those six at dial 0 is present.

Baseline on `origin/main` `6cab714be` (`npm run lenspass -- --owed=kept,own,half,noplate`, `12 passed, 0 failed, 4 owed`):

`owed a built-in lens turned off and on again makes nothing of its own twice, and is drawn on that frame — rheoscopic-mica with the whole chain let go: 0 shaders, 0 pipelines, cartridge noise 256x256, cartridge noise 256x256 sent over; fractal-tunnel with the whole chain let go: 0 shaders, 0 pipelines, cartridge noise 256x256, cartridge noise 256x256 sent over; rheoscopic-mica with the film stock left on: 0 shaders, 0 pipelines, cartridge noise 256x256, cartridge noise 256x256 sent over; fractal-tunnel with the film stock left on: 0 shaders, 0 pipelines, cartridge noise 256x256, cartridge noise 256x256 sent over`

`owed a cartridge of your own, loaded again with the same text, is drawn on that frame from the shader it had — first time 1 shaders and 1 pipelines, again 1 and 1, bare plate on its first frame; the two pictures 0.00 of 255 apart`

`owed under a lens at full strength that does not read the plate, the plate is not drawn — fractal-tunnel: 1 plate display in the frame`

`owed on a 4K picture every lens is drawn at half width and height, looks as it does whole, and leaves the plate under it sharp — the lenses' own pass is 3840x2160; no lensSizeTest to compare the two with yet`

## Notes

- **34a-rev-3**: Implementation committed on `antigravity/feed-34a-rev-3-5-6-lenspass`; `npm run lenspass` waited over 20 minutes on `maclock` (held by `appfilm.mjs` since 02:40:18, queue `#4 of 4`), past the 15-minute wait limit.
- **34a-rev-5**: Implementation committed on `antigravity/feed-34a-rev-3-5-6-lenspass`; `npm run lenspass` (plus `fxprep`, `lensreal`, `cartridge`, `cartridgepasses`, `tunnelsteady`) remains to run once `maclock` clears. The 4K timing reading on a MacBook Pro remains in `docs/plan/needs/34a-rev-lens-pass.md`.
- **34a-rev-6**: Implementation committed on `antigravity/feed-34a-rev-3-5-6-lenspass`; remove ` -- --owed=kept,own,half,noplate` from `scripts/checks.json` once `npm run lenspass` prints `16 passed, 0 failed`.
