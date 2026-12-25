# 38g-2s: the closeup check draws no picture since the shared walls landed
Need: check
Item: 38g-2s
Run: `npm run stillcloseup`
Waits: the bubbles' lane (the shared walls of 38g-2, PR 2222) to find why the air's shape with the neighbour walk does not draw on software WebGPU; `stillcloseup` and likely every lab check that draws the air field are held red on main until then
Added: 2026-12-25

`npm run stillcloseup` reads 39 of 39 in about 2 min 46 s in a cloud session, its first `ok` line at
about 96 s. Since `83df0f7` (PR 2222, 38g-2: shared Laplace walls between pressed air pockets) it
prints no line at all: none in 200 s at that commit, none in 7 min on main at `b786004`, none in
9 min with main at `d7b6618`, against 96 s at `11bae14`, the commit before it. The check's bound in
`scripts/checks.json` is 8 minutes.

What was tried, 2026-12-25: a bisect of main's engine commits by "first `ok` line within 200 s" names
`83df0f7`; with only that commit's change to `src/gpu/wgsl/bubbleShape.ts` and `src/gpu/air.ts`
reverse-applied on today's main plus PR 2212, the check reads 39 of 39 again. So it is that change,
and not the closeup's own code.

Not yet read: whether the time is the shader's compile on SwiftShader (the neighbour walk adds two
nested loops calling `airDiscN` up to sixteen more times a pixel, inlined) or the draw itself, and
what it costs a real GPU (`npm run framecost` on a Mac, a look with pressed pockets). `npm run wgsl`
still compiles every shader in its usual time, which points at the draw or at the plate's full
pipeline, not the module alone.
