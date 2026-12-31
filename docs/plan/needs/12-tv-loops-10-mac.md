# 12-tv-loops: render 4 new calm loops (7..10) on Mac GPU
Need: mac
Mac: mbp
Item: 12-tv-loops
Run: npm run tvloops -- --only=cell-bloom,oil-and-water,soap-film,neon-coral-reef
Waits: uploading the 4 new 30-minute calm loop .mp4 assets to the `tv-loops-1` release on `chromaglass-releases`
Added: 2026-12-29

The owner requested 10 free playable visuals in the Apple TV and Google TV apps. `src/lib/tvLoops.ts`,
`Loops.java`, `CalmLoops.swift`, and `chromaglass-lamp` now list all 10 loops (`cell-bloom`,
`oil-and-water`, `soap-film`, `neon-coral-reef` added as #7..#10). Rendering the 4 new half-hour films
requires a real Mac GPU.
