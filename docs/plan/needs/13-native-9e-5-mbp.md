# 13-native-9e-5: does the engine let go of a buffer mid-map on Metal, and is the grid move what killed the helper
Need: mac
Mac: mbp
Item: 13-native-9e-5
Run: under maclock, (1) `CG_DAWN_NODE=<the built dawn.node> npm run mapsheld` (about a minute); (2) in the old-helper arm of `npm run helperlives`, with the unrepaired `dawn.node` behind a trace of every `destroy` and `unmap` that meets an unanswered map, read the last such line of each launch that dies, on a commit before this item and on one with it.
Waits: (1) all three lines ok, or the labels and stacks it prints for what is let go of on Metal; (2) before this item, a dying launch's last let-go is `dye readback` or `vel readback` from `releaseGpu`; with it, those lines are gone, and either the old helper lives through 24 launches or the trace names what is left.
Added: 2027-01-02

In the cloud the engine let go of 14 buffers mid-map in `npm run mapsheld`'s run, all of them the
solver's dye and flow readback at a grid move, and lets go of none now. Software Vulkan answers a
map within the turn it is asked in, so a buffer whose map is a frame old is never seen waiting
there, and the old helper does not die there of what it does let go of. Both halves of this
reading are what only Metal and the app's own timing on the Mac can say.
