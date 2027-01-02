# 19ak-30j: the same song and seed draw the same film twice, on a real GPU
Need: mac
Mac: any
Item: 19ak-30j
Run: npm run render-app
Run: npm run render-app -- --worker
Waits: "the same seed twice draws the same frames" green in both runs (it read 232 of 240 frames differing on 2027-01-01), with the two Evolve renders and the render after a lost GPU beside it; if any still part, the frame they first part at and the readings the line prints
Added: 2027-01-02

The cause found in the cloud is the rolling hand on the clock glass, which kept its place
round the dish from one render to the next (`src/lib/glassRoll.ts`, `npm run glassroll`
line 9). On software WebGPU the second and third renders of the check's song now give the
same readings frame for frame, where they parted at the song's first kick before. That run
had the glint off and a 128 grid, and a software GPU presents no frame from the app's
canvas, so the check's own line (pixels and readings, 240 frames, the Mac's grid) can only
be read on a Mac. Main's Mac show shard runs both commands, so the answer may already be in
that shard's log on the first full run after this merges: read it there before taking a Mac.

If frames still differ, the frame they first part at says where to look: frame 8 or 9 is
still the first kick (the glass), frame 0 or 1 is 19ak-30k (a render begun while shaders
build), and anything later is new. 19ak-30l lists the state a render's begin leaves that
has not been seen to matter.
