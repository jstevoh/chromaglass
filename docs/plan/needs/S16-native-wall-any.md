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

2026-12-21, the Air at `5a4c720df` (show on an external 4K screen, the built-in panel mirrored): `npm run macshell` 287 of 292, exit 1; the run still has no GPU-process restart step, so S16 is not answered by it. Its five FAILs are the same in all six macshell runs tonight: the Record take plays (3.02 MB webm, a frame read with 0.0 s), ffprobe (73 frames in 0.0 s), the Show menu lit as an open show's (ndi-status and ndi-trademark grey), Send to wall asked 1280x720 and drew 640x360, and the rate with the copy running 26.4 → 12.7 frames/s.

2026-12-22 run (the night of 12-21), the Air at `801eea047`, under maclock: `npm run macshell` 285 of 293, exit 1, and no GPU-process restart in it, so S16 is still not answered. This was the first macshell of the night and it failed eight lines where the two after it failed five: the take's picture (luma spread 43.3, 86 frames, 0.0 s), the MIDI clock at 123.72 BPM against 120, only 43 frames at 256² from the native web engine, no painted frame read back from the lit plate, the Show menu, CoreMIDI's stamps (467.0 / 1115.8 / 0.0 ms before heard) and Send to wall (asked 1280x720, drew 640x360).

Reading 2026-12-23 on the MacBook Pro at `fda70ed91` (plan log `docs/plan/log/2026-12/23-mbp-readings.md`), lock screen up for part 1, so a smoke test for anything paced by the screen: macshell 288 of 296; 2 new FAILs against 12-22 (the focused window's rate line, and the wall at 3.6/s through MetalFX), likely the lock.

Reading 2026-12-23 night on the MacBook Pro at `3ca62bb` (plan log `docs/plan/log/2026-12/24-mbp-readings.md`), screen on and the app's window in front: macshell 317 of 323. No line names the wall keeping its film after a GPU process restart. The MetalFX 3.6 a second and focused-window rate FAILs of 12-23 are gone. The 6 FAILs are in the Record take (vp9 1440x830, 290 frames "in 0.0 s"), the Show menu's items, full screen with one screen, 13-native-2f, and the rate with a copy running (119.8 to 96.5 frames a second). The CG_METAL_PLATE=1 run has the same 6.
