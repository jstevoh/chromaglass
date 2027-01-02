# The engine's own way into the helper's exit 11 is named and closed: a read asked at a grid move and destroyed in the same call

Ships: 13-native-9e-5

What was open. The Mac app's plate helper ended with exit 11 from 12-21 to 12-25. The fault is in
Dawn's Node binding (13-native-9e): a buffer destroyed or unmapped before its `mapAsync` is answered,
then a garbage collection, then Dawn's answer read from a freed record. `mac/dawn/apply.mjs` mends
the binding and every native release since 1.3.3864 carries the mended `dawn.node`. What stayed
unnamed was the engine's part: which buffer it lets go of that way. About 43 grid changes in the
cloud and three watched launches on the MacBook Pro had seen none.

What was found. Read from Dawn's binding at the pinned commit (`GPUBuffer.cpp`, `Core.h`), only two
calls can start it: a JavaScript `destroy()` or `unmap()` on a buffer whose map is unanswered. A
buffer wrapper collected mid-map is the other fault the repair covers, and it lands after the
reject, not in it. So the helper was run with a stand-in for its Dawn that writes down every
`destroy` and `unmap` that meets an unanswered map, with the stack that did it.

It is the plate being carried off a solver at a grid move. `FluidSimulation.releaseGpu` asks the
solver for its readback and disposes of it in the same call. `readback()` (`src/gpu/fluid/reads.ts`)
began with `askRead(false)`: when a step had written since the last read was asked, it encoded two
downsamples and two 590 KB copies, submitted them and mapped the ring's two slots, then returned the
copy it already held. Six milliseconds later in one trace, `gpu.dispose()` destroyed both slots with
those maps waiting. The read could never land: nothing is left to take it.

Why the earlier search missed it. A helper sent one frame at a time has, at the moment of the move,
always asked its read after its last step, so the gate wants nothing and nothing is asked. With
frames in flight, as the app keeps them, a step has been written since.

| the helper on the published `webgpu` 0.6.2, software Vulkan, a grid move every N frames | frames at a time | buffers let go of with a map waiting, before | after |
|---|---|---|---|
| 144 frames, a move every 24 | 1 | 0 | 0 |
| 144 frames, a move every 24 | 2 | 0 | 0 |
| 144 frames, a move every 24 | 4 | 8 | 0 |
| 144 frames, a move every 24 | 6 | 10 | 0 |
| 144 frames, a move every 12 | 3 | 10 | 0 |
| 160 frames, a move every 16 | 4 | 16 | 0 |
| `npm run mapsheld` (240 frames, nine moves, two look changes, a grab, a close and reopen) | 4 | 14 in 792 maps | 0 in 785 |

Every one of them was `dye readback 0` or `vel readback 0`, in pairs, from
`Disposer.dispose < WebGPUFluid.dispose < FluidSimulation.releaseGpu < detachGpu < move`. A look
change and a grab let go of nothing, before or after. A close says little: the helper's close
destroys its device, never the solver's buffers, so the check counts it and does not judge it.

What changed. `readback()` takes what has landed and asks for nothing. Its one caller is
`pullStateFromGpu`, always a line before the solver goes, so the plate carried across is the same
copy as before, and each grid move no longer pays for a read nobody can have.

The check. `npm run mapsheld` (`scripts/mapsheld.mjs`, its stand-in `scripts/mapsheld-trace.cjs`),
on the Mac's `fifth` shard beside `dawnmaps`. The trace is first shown eight buffers destroyed
mid-map on purpose beside eight ordinary readbacks and must count exactly the eight. With the old
line written back it is red: 14 let go of, seven of each buffer. `scripts/mutants.json` holds that
fault as `readback-asks-a-read-it-destroys`.

What is not shown. That this call is what killed the launches on the MacBook Pro. In the cloud the
old helper let go of 16 buffers this way with a collection forced after each and lived: each time
Dawn's answer found the freed record not yet used again, read "rejected" in it and returned. The
fault needs that record handed out again first, which a loop that maps its next buffers at once
gets (`npm run dawnmaps`: the published package dies in 8 of 10 runs on the same machine, and in
none when the loop keeps its promises). Whether the app's own timing on the Mac gives it that at
a grid move is the reading in `docs/plan/needs/13-native-9e-5-mbp.md`, which pairs each dying
launch with its last let-go.

## Found

- **13-native-9e-6** (S, open): a ring's slot whose map is a frame old at disposal. On software Vulkan a map is answered
  within the turn it is asked in, so the cloud cannot see a `ReadbackRing` slot (the stats, the
  phase, the gap, the motion, the carry plan, the probe) still out when its owner's `Disposer`
  runs. On Metal a map is out for a frame or more, so a solver let go of at a grid move may
  destroy those too. `npm run mapsheld` on the Mac is what reads it. If it shows any, the ring
  should hold a busy slot until its map is answered and destroy it then.
- **13-native-9e-7** (S, open): `WebGPUPadGrab.dispose()` destroys busy slots (`src/gpu/padGrab.ts`): a grab let go of
  mid-read does the same thing. Not seen in the run (no pad picture in it), read from the code.
- **13-native-9e-8** (S, open): `readKept` destroys the buffers of a keep whose maps are still out when one of them rejects
  (`src/gpu/fluid/keep.ts`, its `finally`). Read from the code, not run.

## Notes

- **13-native-9e**: the repair stays. The engine no longer does this at a grid move, but the items
  under Found can, and a page or an add-on may let go of a buffer as WebGPU allows.
- **13-native-9e-2**: read on 2027-01-02, Dawn's `main` (344a93a43667) has `AsyncRunner` holding a
  counted `wgpu::Instance`, so that fault is mended upstream and waits only for a package that
  carries it. The published `webgpu` 0.6.2 still has it: a stand-alone script of 100 maps lived in
  5 of 5 runs with the `GPU` object held and died in 5 of 5 with it dropped (exit 134 or 139).
- **13-native-9e-3**: the report to Dawn is drafted for the owner and is not sent. The promise fault
  is unchanged on Dawn's `main` at that commit (`interop/Core.h` still deletes the `State` in the
  finalizer, and the map callback still reads it first). The draft's stand-alone script, on the
  published package in the cloud with the allocator scribbling: destroy mid-map died in 9 of 10
  runs, unmap in 6 of 10, the control in 0 of 10. Holding every buffer for the whole run changed
  nothing (8 of 8 died); holding every promise removed it (0 of 8), which is the freed record
  named by measurement and not only by reading.
- **13-native-9e-4**: answered by the release thread's entry: a take without `--from-page` is
  H.264 by design.
