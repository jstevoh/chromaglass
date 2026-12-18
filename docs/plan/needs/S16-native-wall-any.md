# S16: native Mac wall keeps the film after a GPU-process restart
Need: mac
Mac: any
Item: S16
Run: npm run macshell
Waits: S16's native Mac app verification (the Metal wall with a film playing after a GPU-process restart)
Added: 2026-12-17

The web plate's `S16` half is verified on `main` (`LiquidVisualizer.tsx` keeps `stopFilm()` on unmount only, and both a forced device loss and a resolution change keep the `<video>` element, object URL, live MediaStream track, and film luminance within 0.5%). The Mac app's native Metal wall after a GPU-process restart still needs verification on a Mac.
