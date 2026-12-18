# S16: native Mac wall keeps the film after a GPU-process restart
Need: mac
Mac: any
Item: S16
Run: npm run macshell
Waits: S16's native Mac app verification (the Metal wall with a film playing after a GPU-process restart)
Added: 2026-12-17

The web plate's `S16` half is verified on `main` (`LiquidVisualizer.tsx` keeps `stopFilm()` on unmount only, and both a forced device loss and a resolution change keep the `<video>` element, object URL, live MediaStream track, and film luminance within 0.5%). The Mac app's native Metal wall after a GPU-process restart still needs verification on a Mac.

2026-12-18: `npm run macshell` was run for this on the Air and has no step that restarts the GPU
process with a film on the wall, so it cannot answer S16; its four FAILs were Record take, ffprobe,
MIDI clock and the projector check's exit, none of them S16. This need waits on a macshell step
(or a scratch script) that kills the GPU process with a film playing and reads the wall after.
