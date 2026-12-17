# 46d: every look's step, stage by stage, on the Air
Need: mac
Mac: air
Item: 46d
Run: npm run stages -- --looks all --json scratch/stages-all.json
Waits: the "every look at G², costliest step first" table: which looks' steps cost most at the pinned grid, and which stages make it
Added: 2026-12-17

`stages` timed only Classic. `--looks` now loads each look fresh with `?stages` at the same
pinned grid and prints one table, costliest step first; 33 looks take about twenty minutes, so
run it under maclock (`--timeout 1800`). A cloud session cannot read it: under software WebGPU the
renderer is not up by the time the script reads `chromaglassDebug().webgpu` (main's own script
fails the same way there).
