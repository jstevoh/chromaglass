# 13-native-9e-5: does a grid move let go of a buffer mid-map on Metal, with the moves spaced out
Need: mac
Mac: mbp
Item: 13-native-9e-5, 13-native-9e-9
Run: under maclock, with main's `scripts/mapsheld.mjs` and `CG_DAWN_NODE=<the built dawn.node>`, `npm run mapsheld -- --every 64` on main, then the same script on `7f3960ba^` (the commit before the repair), three runs each (about a minute a run).
Waits: main reads 0 let go of; the commit before reads some `dye readback` or `vel readback` from `releaseGpu`. Both at 0 means the grid move was never the trigger on Metal, and 13-native-9e-5's guess at what killed the helper on 12-26 is wrong.
Added: 2027-01-02

Read on 2027-01-02 at the check's own spacing of sixteen frames: 0 let go of at `7f3960ba` and 0 in
2,236 maps over six runs at the commit before, on both Dawns, every helper alive. The unrepaired build
lived 24 of 24 launches that night too, with no let-go in its trace.
