# 53-13-3b, 53-13-3c: the canvas viewed once a frame; the reads' writes were already gone

Ships: 53-13-3b, 53-13-3c

**53-13-3c, one view of the canvas a frame, not two.** The stage made a view of the canvas's
texture for the painter, and the flash guard's probe, riding the same frame as a `FrameRider`,
made a second view of the same texture to bind it. The canvas hands out a new texture every
frame, so one view a frame is the floor, but nothing needed two. The stage now makes its view
once in `frame()` (the clear pass and the painter use it) and hands it to every rider's `after`
beside the texture; the probe binds that view and makes none of its own. NDI Out, when it
shrinks the canvas to the receiver's size (padGrab.ts, the same rider list in draw.ts), made a
third view of the canvas for its own pass; it now binds the stage's too (`encode` takes an
optional `view`). With NDI Out on, 3 views of the canvas a frame become 1. `measure` and
`measureNow`, which are given a texture without a frame, still make theirs, and so does `after`
when it is called with no view (`npm run framereads` rides the probe on a texture of its own).

**`npm run devicecalls`** now drives the real `WebGPUStage.frame` (a stage built on the
prototype with a fake device and canvas) instead of standing in for it, so the count is the
stage's own. Before: 2 views of the canvas a frame (60 the stage's, 60 the probe's in 60 frames).
After: 60 in 60 frames, the probe's 0, and the probe's group holds the stage's view every frame.
The probe check's bar went from "at most one view and one group" to "no view, one group, bound
to the stage's view"; a new check counts the stage's views of the canvas (exactly 1 a frame,
and the painter given it); NDI Out's shrink rides after the probe and must bind the
stage's view every frame; a frame with no painter must clear through the one view and hand it on;
the probe's and the shrink's groups are caught at the pass each was set on (not "the newest
group"). Controls: the probe's `after` with no view makes one and the counter sees it; a rider
that drops the view inside a real frame gives two views of the canvas and the probe unbound.
Forced faults, each red: the shrink ignoring the view (3 checks), the clear pass making its own
view, the stage handing riders no view, the probe ignoring it.

**53-13-3b was already done on main.** Its two halves: (a) `readbackAsync` rewrote `sim` each
call; `simWrite` (PLAN 46r-1) compares bits and skips a write that sets the sizes the buffer
already holds, so the reads' writes stopped there (watched sim writes 19 to 12). (b) `packDye`
and `packVel` as one kernel: `packVel` (wgsl/pack.ts) already writes dye and velocity in one
dispatch, and there is no `packDye` kernel. Shipped here only the tidy left beside it: the three
`arg('none', [0, 0, 0, 0])` in fluid/reads.ts are `arg4('none', 0)` (same 32 bytes, no array
literal a read), and a stale comment in scripts/framereads-owed.mjs naming `packDye`.

## Found

- **53-13-3d** (S, open): `askRead` (fluid/reads.ts) makes a `new Float32Array(data)` for each landed
  reading. Landed readings are rarer than frames, so it is small; a ring of views kept per
  buffer, as the probe now does, would make it none.

## Notes

- **53-13-3**: its follow-ups 3b and 3c are closed by this entry; `FrameRider.after` now takes
  `(encoder, target, view)` and `WebGPUPadGrab.encode` an optional last `view` (src/gpu/README.md).
  NDI Out at the canvas's own size copies the texture and binds nothing, as before.
