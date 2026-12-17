# 53-13-3: the post chain and the probe write the GPU only what changed

Ships: 53-13-3

**The post chain wrote its uniform buffer up to three times a frame.** `effects`, `stock` and
`finish` each packed their fields and called `writeBuffer`. All three passes are encoded into one
encoder and submitted once (draw.ts), and a staged write lands before the submit, so every pass
read finish's last write anyway. Now only `finish` writes, through `writeUniforms`, and only when
the packed bytes differ from the bytes it wrote last. The pack is cumulative, so the GPU sees the
same bytes as before on every frame (the harness compares them field by field).

**The probe wrote its arguments every frame and unpacked the same reading again.** It now writes
size, tile count, gamut and top only when one of them moves. It unpacks the ring's reading only
when a new copy has landed (`ReadbackRing.landed`), and keeps one Float32Array per ring buffer
instead of making one a frame. The canvas view and bind group stay one a frame: the canvas hands
out a new texture every frame, so nothing can cache them (sharing the stage's view is 53-13-3c).

**`npm run devicecalls`** (new, node, logic shard): a fake device counts writes, groups and views
over a 60-frame story (stock on and off, the test effect over the stock and alone, the dimmer,
top, gamut, size and height moved alone). Old code: 88 post writes and 60 probe writes, up to
3 in a frame, all 29 steady frames writing; 9/12. New: 30 and 5, at most 1 in a frame, steady
frames 0; 12/12. Controls: frame 0 writes both, each moved setting costs its write, and a field
packed but not written is caught by the byte comparison. Reviewed once by check-skeptic; its five
gaps (effects path, exact lag, gamut and height alone, empty steady list, shared bundle) are closed.

Not this change: `npm run lint` shows 4 errors (scripts/lab-chain.ts, src/gpu/groupCache.ts,
src/gpu/kit.ts, GPUBindGroupEntry types) with and without it, at acfaf10; `npm run mixer`'s browser
half dies on a page navigation in the cloud browser on main's code too, and its source half (every
finish uniform packed) passes.

## Found
- **53-13-3b** (S, open): the rest of the 53-13-3 row, outside this territory: `readbackAsync`
  rewrites `sim` each call, and `packDye` + `packVel` could be one kernel.
- **53-13-3c** (S, open): the probe makes its own view of the canvas each frame; the stage already
  makes one for the painter. Hand it over through `FrameRider.after` (src/gpu/stage.ts) to save
  the second view a frame.
