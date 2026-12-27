# 38h-16cf: the bubble film's ring pass, its cost and its look on the MacBook Pro
Need: mac
Mac: mbp
Item: 38h-16cf
Run: npm run framecost -- --looks oil-and-water --display native --query "set=plateScale=regular;macroZoom=1"
Waits: the plate pass milliseconds before and after, against a bar of 0.3 ms extra per frame, and a before and after film of a wide bubble with a thread of dye drifting by
Added: 2026-12-27

38h-16cf takes twelve texture reads out of every pixel of a wide bubble and adds one small compute
pass a frame (`src/gpu/filmRing.ts`), so the plate should come out the same or a little cheaper. The
cloud cannot measure Metal frame cost.
