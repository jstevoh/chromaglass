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

2026-12-19, the Air at `27b2a2ade` (scratch script, 2:08 AM PT): the wall was live before the kill
(14 frames presented, MetalFX 640x360 to 1920x1080, none dropped), but the film never loaded:
`/landing/films/effervescence.mp4` gave MediaError 4 before the kill (see S16b). Killing WebKit's
GPU process left the wall dark: a new GPU process started, yet the page sent 0 frames for the next
30 s. So two questions stay open: does the page ever recover (watch longer than 30 s), and does a
film keep playing (needs S16b or a blob/file URL for the film).
