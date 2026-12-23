# 28j-5: the plate's turn across a rotation-route change, read on a GPU
Need: mac
Mac: air
Run: npm run rotationfade
Item: 28j-5
Waits: one `npm run rotationfade` on the Mac reading green, then `rotation-fade` out of `--owed` in scripts/checks.json
Added: 2026-12-19 (the line landed 2026-12-22, owed: Antigravity brief 3600-28j-5-rotationfade)

`npm run desk` holds the fade's weights and a mirror of `house.ts`'s formula, not a frame: the
road from the fade to the frame (setSettings, never `sanitizePatch`, which drops `rotationFade`)
is what `scripts/rotationfade.mjs` reads. Under a steady 55 Hz tone it Goes from Lava Pop with
`audioMappings.rotation: 'bass'` to Lava Pop itself (route 'none') over one second and reads the
front plate's turn rate in 100 ms windows: no step past 30% of the drop, with a hand-made switch
as the control that must put 40% or more in one step. In a cloud session no window has a rate
(0.4 solver steps a second), so it prints owed. On the Mac: if it reads green, take
`rotation-fade` out of `--owed` and delete this file; if the control fails, the bar needs work,
not the road.

2026-12-23, the Air at `7047bbc84`, under maclock: red, two FAILs. The turn rate reads in only 21 of the 35 windows, with a gap across the fade itself, and the Go's biggest step is 0.0023, 34% of the drop (bar 30%). The hand-made switch, the control, put only 30% in one step against the 40% it must, so by this file's own rule the bar needs work before the road is judged. `rotation-fade` stays in `--owed`.
