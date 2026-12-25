# 50c-2n, 50c-2i: a portrait clip and the dye probe from the engine's worker, on Metal
Need: mac
Mac: air
Item: 50c-2n
Run: npm run workertake
Run: npm run dyeprobe -- --worker --mode=live --seconds=120 --out=scratch/dyeprobe-worker
Waits: the real-GPU length of a portrait take, and the dye probe's start and contact sheet on a slow worker
Added: 2026-12-25

`workertake` takes about five minutes. Its portrait line should read a 9:16 file from the proxy
canvas, as long as the take, moving and with sound; software WebGPU draws a frame every few
seconds, so the cloud cannot hold the length. `dyeprobe` read, before, "the engine never beat
steadily" (gaps 1.3, 0.5 and 0.5 s in three runs, 1.59 steps a second) and lost its page before the
sheet. Now it should say it was steady in a few seconds, or how far apart the beats were, and leave
`sheet-live.jpg`, or name why it could not.
