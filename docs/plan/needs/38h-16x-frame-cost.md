# 38h-16x: what the exact-edge air splat and the live gap read cost a frame on the MacBook Pro
Need: mac
Mac: mbp
Item: 38h-16x
Run: npm run framecost -- --looks oil-and-water --display native --query "set=plateScale=regular;macroZoom=1"
Waits: the frame's GPU milliseconds before and after 38h-16w and 38h-16x at zoom 1 with bubbles up, against a bar of 0.3 ms extra per frame
Added: 2026-12-26

The air splat (`src/gpu/wgsl/air.ts`) read a pocket's depth at sixteen points a texel. It now
sums the texel's four edges at four points each, in the ring of texels the rim can reach, and a
fingered or stretched pocket works its rim out at every point.
While there are bubbles on a thin gap the solver also copies its gap field back once a step
(38h-16w). The cloud's software GPU cannot say what either costs on Metal. Compare `main` before
this merge and after, under maclock, with bubbles up.
