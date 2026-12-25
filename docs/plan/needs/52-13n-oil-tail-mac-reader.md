# 52-13n-2: the app reads the oil's tail, read on a Mac
Need: mac
Mac: any
Item: 52-13n
Run: npm run raytrace
Waits: the oil lens in the rays' picture; until this lands the rays draw level dyed water with no oil in it
Added: 2026-12-25

The page now sends the oil as its own tail after the spheres and the finish's tail (`CGO1`,
u32 side, f32 Cauchy A, f32 B, then side² f32 of thickness in metres; `src/lib/rays.ts`,
`RAY_OIL_MAGIC`), and `decodeRayFields` says what scene the bytes are. The app ignores the tail.

Build, in a thread that has a Mac (no PR job compiles Swift):

1. `mac/Sources/ChromaGlassRay/RayFields.swift`: after the finish's tail (or in its place when
   there is none: walk the tails by their magic), read `CGO1`. In `scene()`, with oil: media
   `[air (1, 0, 0), oil (A, B, 0), water (1.324, 3046, dyeStrength)]`, layers
   `[(top, 0, 1), (underside, 1, 2)]`, the underside on the oil's grid = the top at the nearest
   of its cells less min(thickness, top), never under the floor. With none: as today.
2. `mac/Sources/cgray-probe/main.swift`, `live`: print `layers: [{ side, above, below, heights }]`
   (upper first, heights in metres row by row) and `media: [[A, B, dye], ...]`.
3. `npm run raytrace` on the Mac: line 7's two oil lines (a domed top; the live shape, with
   the finish's tail before the oil's) stop printing `owed` and count (`sameScene` in
   `scripts/raytrace.mjs`, held anywhere by line 0c). They count from the moment
   RayFields.swift names `CGO1`, so the reader and the probe's print land together. The
   reader zeroes a height that is no number, as `decodeRayFields` does.
4. Then 52-13n-3 in the log entry `docs/plan/log/2026-12/25-52-13n-oil-two-surfaces.md`: a cell
   with no oil is one face of air over water, not two faces in one place.
