# S16: a GPU rebuild keeps the film

Ships: S16

`src/components/LiquidVisualizer.tsx` already keeps `stopFilm()` on unmount only (`useEffect(() => () => stopFilm(), [])`), so `mountEngine` rebuilds (`glEpoch` from a lost device) and solver/canvas resolution changes leave the `<video>` element, its blob URL, and its MediaStream tracks intact while `makeDraw` re-uploads `film.video` to the new `WebGPUPlate`'s `film` texture on the next frame. No code change was needed.

Measured on the built app with `scratch/s16.mjs` (Metal WebGPU `apple metal-3 +f16 +subgroups`, `look=classic`, `play=0`, `lampGround=0`, `lampHotspot=0`, `secondLamp=0`, `gelAmount=0`, `lumiaAmount=0`, `filmMix=1`, `filmKey=0`, cleared dye so the bare plate reads `lum=0.00`):

- **Forced device loss (`window.chromaglassDebug().loseDevice()`):** recovery in `539ms`; before `currentTime=3.028s paused=false srcLoads=true lum=192.91 sameEl=true kind=file gpuN=512 frame=960x540`; +20ms after recovery `lum=17.59 currentTime=3.606s` (mid 0.6 s fade-up); at +1s `lum=192.91 currentTime=4.614s`; at +2s `currentTime=5.640s paused=false srcLoads=true lum=192.91 sameEl=true kind=file gpuN=512 frame=960x540 lumDiff=0.00%`.
- **Resolution change (`simResolution` 512→256 and viewport 960×540→1280×720):** before `currentTime=5.649s paused=false srcLoads=true lum=192.91 sameEl=true kind=file gpuN=512 frame=960x540`; +2s after `currentTime=7.904s paused=false srcLoads=true lum=192.90 sameEl=true kind=file gpuN=256 frame=1280x720 lumDiff=0.01%`.
- **Webcam MediaStream across `loseDevice()`:** before `currentTime=0.833s paused=false lum=83.04 tracks=live`; +2s after `currentTime=3.013s paused=false lum=83.43 sameEl=true tracks=live lumDiff=0.47%`.

Also verified `npm run keepliquid` (`all 5 ok`), `npm run videolamp` (`17/17 checks passed`), `npm run panel` (`275/275 checks passed`), `npm run lint` (exit 0), and `npm run sizes` (`all passed`).

## Found

## Notes
- **S16**: Check owed (Claude) — add a line in `scripts/crash.mjs` verifying that a forced device loss and a resolution change with a film playing keep `currentTime` rising, `paused === false`, and film-area plate luminance within 15% of before. The Mac app's native wall after a GPU-process restart is queued in `docs/plan/needs/S16-native-wall-any.md`.
