# 59-20e: cut gels lie on the plate scene before the camera lens

Ships: 59-20e

Cut Gels and black card now render onto the camera's own scene texture before `cam.draw` whenever Camera Lens is active (`src/gpu/camera.ts`, `src/engine/frame/draw.ts`), so depth-of-field blur, bloom, refraction, chromatic aberration and sensor grain act on the cut edges just as they do on the liquid. `GelPass` now keys its three render pipelines by `to.format` (`src/gpu/gelPass.ts`) so it runs on `bgra8unorm`/`rgba8unorm` for Classic camera scenes as well as `rgba16float` for Physical camera scenes and the post chain. `WebGPUCamera.prepare` prepares the gel pipelines ahead when a look opens with both camera and gels, and `WebGPUCamera.gels` allocates `sceneAlt` and `GelPass` lazily only when `gelsOn(settings)` is true. When the camera is off, `post.gels` continues to run inside the post chain as before; when `cutGels` is 0, nothing extra is allocated or run and the output is byte-equal to `main`.

Measured with the new `npm run gelslens` (`scripts/gelslens.mjs`, `scripts/gelslens-entry.ts`, calling `makeDraw` directly with the real `WebGPUCamera`, `WebGPUPostChain` and `GelPass`):

| Check | `main` (`9b9752ef9`) | After fix |
|---|---|---|
| Classic `cut-gels` (`scene` / `camOut`) | `0.0%` of `11845` (`mean Δ 0.0` / `0.0000`) | `100.0%` of `11845` (`mean Δ 215.0` / `0.6158`) |
| Classic `gel-tiles` (`scene` / `camOut`) | `0.0%` of `11629` (`mean Δ 0.0` / `0.0000`) | `100.0%` of `11629` (`mean Δ 212.4` / `0.6472`) |
| Classic `black-card` (`scene` / `camOut`) | `0.0%` of `11593` (`mean Δ 0.0` / `0.0000`) | `100.0%` of `11593` (`mean Δ 225.0` / `0.6167`) |
| Physical `cut-gels` (`scene` / `camOut`) | `0.0%` of `11845` (`mean Δ 0.0000` / `0.0000`) | `100.0%` of `11845` (`mean Δ 0.8802` / `0.7890`) |
| Physical `gel-tiles` (`scene` / `camOut`) | `0.0%` of `11629` (`mean Δ 0.0000` / `0.0000`) | `100.0%` of `11629` (`mean Δ 0.8660` / `0.7839`) |
| Physical `black-card` (`scene` / `camOut`) | `0.0%` of `11593` (`mean Δ 0.0000` / `0.0000`) | `100.0%` of `11593` (`mean Δ 0.8998` / `0.7659`) |
| Classic `bgra8unorm` `cut-gels` (`camOut`) | `0.0%` of `11845` (`mean Δ 0.0000`) | `100.0%` of `11845` (`mean Δ 0.6158`) |
| Black Card bloom across hole edges (`26531 px`) | `mean lift 2.96/255, max 13.7/255` | `mean lift 52.29/255, max 188.3/255` |
| Black Card DoF blur across hole edges (`17573 px`) | `mean Δ 0.00/255, max 0.0/255` | `mean Δ 41.09/255, max 201.0/255` |
| Black Card sensor grain between `time` 1 and 2 (`17959 px`) | `0.3%` moved, `mean Δ 0.01/255` | `55.1%` moved, `mean Δ 0.56/255` |
| No gel vs `main` baseline | saved | `Classic-cam: 0 diff bytes, Physical-cam: 0 diff bytes, Classic-cam-stock: 0 diff bytes` |

## Notes
- **59-20e**: `npm run gelslens`: `5/15` failing on `main` (unit bug on Classic `camOut` threshold corrected before the final pass), `16/16` passing after the fix; `npm run cutgels`: `20/20` passing; `npm run wgsl`: `373 shaders` checked.
- **59-20e**: `scripts/lab-entry.ts` still calls `post.gels` after `camera.draw` for lab renders (untouched because existing check scripts were left unchanged); no existing check sets both `camera` and `cutGels`.
- **59-20e**: `npm run gelslens` is not yet registered in `scripts/checks.json`.
