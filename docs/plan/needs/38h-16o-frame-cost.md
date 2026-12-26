# 38h-16o: the outward layer-light trace's plate pass cost on the MacBook Pro
Need: mac
Mac: mbp
Item: 38h-16o
Run: npm run framecost -- --looks oil-and-water --display native --query "set=plateScale=regular;macroZoom=1"
Run: npm run framecost -- --looks oil-and-water --display native --query "set=plateScale=regular;macroZoom=2"
Waits: the plate pass milliseconds before and after 38h-16o at zoom 1 and Regular 2x, against a bar of 0.3 ms extra per frame
Added: 2026-12-26

38h-16o adds seven outward `decodeFluid` turns inside the existing `ri` loop of
`src/gpu/wgsl/plate/bubblesDrops.ts` (running only on pixels inside a bubble's own footprint and
skipped on closeup `dropCam >= 0.999`
and on a pancake's flat middle). The cloud cannot measure Metal frame cost. Compare the
plate pass on the MacBook Pro on `main` before this PR's merge and after, at zoom 1 and Regular 2x
(the two lines above, under maclock, on a look with bubbles up such as `oil-and-water` or a
bubbled plate), confirming the added cost is under 0.3 ms per frame.
