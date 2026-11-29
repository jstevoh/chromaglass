# 52. Light and lens as a photograph sees them (asked 2026-11-28)

*Asked 2026-11-28 by the owner, after the foam takes still read "like a cartoon vs. a
photograph": "I want things to push the absolute limits of what GPUs can render real time.
We will have a really capable GPU very soon." Then, the same evening: "lump as much of this
together as possible and push things through asap." The page for the owner, with the
architecture drawn and the tiers: https://claude.ai/artifact/HGTMW1spKbn1pB4N5xog4v*

**What the audit found** (main 0e3cee5; the code audit with file and line for every claim is
in the project's shared files, `photoreal-2026-11-28/audit-code.md`). The physics underneath
is mostly real (the dye is Beer–Lambert absorbance, the soap film has a CIE spectrum, the
foam film a thickness), and the last steps of the drawing undo it:

- every pass works in 8-bit display values, and the saturation grade clips every pixel to
  0–1 (`saturate3`, `wgsl/plate.ts`, called once per display output), so no highlight is
  ever brighter than a white wall, and the camera's bloom, depth of field and grain work
  from that clipped 8-bit picture;
- gamma 2.2 by hand, no tone curve but the camera's ACES fit on display values, an sRGB
  `bgra8unorm` canvas with no colour space and no tone mapping (`gpu/stage.ts`), even on a
  screen with HDR and P3;
- five unrelated height sources and no one surface per layer; refraction everywhere a
  sideways nudge of texture coordinates (`dropLens.ts`, `wgsl/camera.ts`); no environment,
  so speculars come from a fixed corner, a two-colour room or a box;
- the thin film's default is an RGB cosine rainbow; the real spectral table is off in every
  look; caustics are traced but no shipped look turns them on; the camera pass is on in no
  shipped look;
- quality tiers pick only grid size and pixel ratio; no tier turns any shading on or off;
- the GPU is asked for two optional features (timestamps, filtered 32-bit textures), not
  `shader-f16`, `subgroups` or an HDR canvas.

Reference reads with reelreader's structure read (0.2.3): 24 references and the owner's foam
film give a median illustrated index of 0.26 (0 photographic, 1 drawn), the foam film 0.18
with 64 speculars a frame; our Foam Light read 0.45, 0.36 with the back foam
(`photoreal-2026-11-28/refs-structure-reads.md`). What the read could not measure (dynamic
range, container facts, noise against grain, bokeh, refraction, specular consistency,
thin-film order) went to reelreader's own plan as R-50 to R-61 (jstevoh/reelreader#26).

**The architecture.** One light-and-lens layer every look draws through: the solver's
fields → one surface per layer → lights as objects → the wall view (lamp, plate, objective
pupil, wall) or the macro view (a camera ray reflected and refracted) → the scene in linear
HDR light → a physical lens → a sensor → a finish to the screen (HDR and P3 where it has
them) or the projectors (SDR). Every change to how looks draw goes behind a **Light**
setting, Classic (today's picture) or Physical, until the owner judges the films.

**The work, folded into as few PRs as the owner asked** (each its own thread):

- **52-1. The shared optics.** `src/lib/optics.ts` and its WGSL twin `src/gpu/wgsl/optics.ts`
  (`opticsWgsl(bands)`): exact Fresnel, Snell in 3D, Cauchy's dispersion for water, oil and
  glass, spectral bands to linear sRGB under the lamp, Airy's thin film over its own 16 bands
  with each band's fringes washed out by a Nyquist window, Beer–Lambert, and the
  `OpticsSurface` and `OpticsLight` types with a disc or ring light seen along a ray and a
  surface's mirror image of it. `npm run optics`. **Shipped** (this PR).
- **52-2 with 52-3. The scene in linear HDR, and HDR and P3 out** (thread "Draw the scene in
  linear HDR"): unclipped linear light in half-float (or `rg11b10ufloat`) between passes,
  camera, stock, focus, glint, mixer and projector in linear, one Finish pass (exposure, a
  filmic tone curve, encode, dither); an extended-range P3 canvas on HDR screens with the
  projectors, stream and phones SDR through the same shoulder; the `lightModel` setting
  (Classic or Physical) with its desk and phone controls.
- **52-4 with 52-6. One surface per layer, and refraction by rays** (thread "Give every
  layer one real surface"): height, normal, liquid and film thickness and index per layer
  from each look's own physics, replacing dye-as-height; two interfaces by Snell's law
  through it, sampling the layer behind, the back plate or the lamp, with dispersion.
- **52-5. Lights as objects, reflection everywhere**: the projector's lamp and condenser; for
  macro a ring light, a softbox and a small HDR room; Fresnel reflection on every surface,
  retiring the fixed-corner glint, the two-colour room and the box highlight. After 52-2.
- **52-7. Spectral colour**: the dye through 8 or 16 bands with the lamp's spectrum; the Airy
  film by default; Lamp Ground's paint retired. After 52-2.
- **52-8. Caustics wherever they would be seen**, at the lamp's real throw, a finer mesh on
  the strongest tier. After 52-2.
- **52-9. A physical lens**: thin-lens depth of field from real depth with iris-shaped bokeh
  in HDR (47d), lateral and axial colour fringe from the glass, glare from the aperture's
  point spread, cos⁴ vignette, motion blur from the flow and a shutter angle. After 52-2, 52-4.
- **52-10. Sensor and time**: shot and read noise in linear before the tone curve, film
  stock as a response curve, temporal accumulation, supersampling on the strongest tier.
- **52-11. Half-precision and subgroups** (thread "Turn on half-precision and subgroups"):
  `shader-f16` in the hot plate and blur passes, `subgroups` in the reductions, each where
  the adapter offers it. **Shipped (#1104):** the device asks for both where offered
  (`?gpufeat=off`, `?f16=0`, `?subgroups=0` withhold them), every shader is cut at compile time
  by its `/*#if f16*/` and `/*#if subgroups*/` marks so a device without them runs today's text
  (`src/gpu/shaderCaps.ts`), and the flash guard's probe and the plate's stats fold by subgroup
  (`wgsl/fold.ts`). `npm run gpufeat` on the Air (Metal, both granted): 0 of 262144 channels
  differ, stats within 8e-8, the probe's known mean exact; `--timing` reads each pass off and
  on. The Air's step at 768² (stage-split): surfaceHeight 54 ms, advect dye 45, mix 40, carry
  heat 28, the plate 16; totals unchanged within run-to-run noise. f16 went in no pass: see
  52-11c.
- **52-11b. The projection's plate mean by subgroup, after an order-free sum.** Folding
  `divTiles`/`divFold` by subgroup moved the lab's seeded plate by up to 3 levels in 63
  channels after 24 steps; re-associating the same sum on the old tree moved 36 by up to 3.
  The mean is a small difference of large sums and its last bits steer the closed plate's one
  free mode, so the solve keeps the tree's order until the sum's answer does not depend on
  the order (fixed point, or a compensated sum both paths share). `wgsl/fold.ts` says why.
- **52-11c. Half maths where a pass is bound by its arithmetic.** The marks are ready and the
  Air grants `shader-f16`, but neither pass the brief named pays: the focus blur is up to 32
  bilinear taps through half-float textures, bound by its fetches, and its sums need f32 (32
  taps in f16 put a dark pixel's mean off by several levels); the plate is 7.5 to 16 ms against
  the solver's 49 to 215 a step. The first ALU-bound user is the optics band loops
  (`optFilmRgb`, 16 bands a pixel) once 52-2 or 52-4 draws through them: write the band maths
  in `f16` under a mark, keep the accumulators f32, and hold it with `npm run gpufeat`'s (f)
  and `--timing` on the Air.
- **52-12. The frame off the main thread at the screen's rate** (thread "Draw off the main
  thread at 120 Hz"): the GPU frame in a worker with an OffscreenCanvas, beside 50c's engine
  move, paced to 120 Hz where the screen runs it. **Pacing and probe shipped, the move waits
  on 50c** (#1103): the governor judges a missed frame in steps, not 60 Hz milliseconds
  (46e; Poster's 1135 skipped steps on a 120 Hz screen go to 0 in the replay), and
  `npm run offthread` measured the worker before it is built (50d-0: a frame starts 6.8 to
  10.1 ms late at the 95th on the page, 1.2 ms in a worker). The worker itself waits on the
  engine moves 50c-3 to 50c-7. Found: 46e-4, sixty steps on 120 Hz is each image drawn
  twice, so real 120 Hz motion needs a 120 step rate.
- **52-13. A native Metal renderer, scoped** (thread "Scope a native Metal renderer"): can
  the WGSL run natively through Dawn in the Mac app with MetalFX upscaling and Metal ray
  tracing as extra passes; a proof on the owner's always-on Mac and a report, no merge.
  **Done 2026-11-28** (report in the owner's shared files; benches and every round's numbers
  in `~/cg-scratch/metal-spike/` on that Mac, `all.sh` reruns them under the Mac lock).
  Measured on the M4 (10 GPU cores), medians of three alternating rounds:
  - **Going native buys no speed.** The app already draws through Metal (Electron 44 is
    Chrome 152, whose WebGPU is Dawn on Metal). The same Jacobi chain costs 14.5 µs a
    dependent dispatch at 256² in Chromium, 15.1 in dawn.node, 14.1 to 14.3 with validation
    and robustness off; at 768² all hosts cost 36 to 44 µs, the synthetic chain
    bandwidth-bound (the solver's own step is not: counted by hand it moves about 7 to 13 KB
    a cell, 15 to 50% of the Air's bandwidth, so its four heavy carries are bound by their
    loads, the faces rebuilt in every substep; 52-13a-1). Only Metal's
    concurrent encoder with explicit barriers, which WebGPU cannot ask for, is cheaper:
    4.6 µs, about 3.7 ms off a 370-dispatch step.
  - **Four kernels are the step.** `npm run stages` at 768²: surfaceHeight 49 ms, advect dye
    42, mix 37, carry heat 25, 78% of the stages; the whole step 88 to 140 ms, and the
    ladder holds 60 fps only at 256². Pixels are the small part (halving them at 512² saves
    7.8 ms), so upscaling helps this Mac little today.
  - **MetalFX on the M4:** spatial 2.8 ms and temporal 4.6 ms from 1280×800 to 2560×1600
    (4.2 and 9.4 from 1080p to 4K); the frame interpolator 16.2 ms and the denoised
    upscaler 18.7, too dear at 60 fps here. Our velocity field is the true motion field
    the temporal scaler asks for.
  - **Hardware ray tracing on one heightfield** (512², 522k triangles, 2560×1600, in and
    out through the surface): 6.2 ms against a 64+6-step march's 7.8 at one ray a pixel,
    22.9 against 33.0 at four, plus a 1.9 ms refit each frame (a rebuild is 12 ms). It pays
    for what a march cannot do: bubbles and drops as geometry, layered glass, bounces.
  - **What the app offers a side-car:** `getNativeWindowHandle()` is an NSView* for a
    CAMetalLayer; offscreen `useSharedTexture` hands the page's frame as an IOSurface
    (rgbaf16 among its formats). The app has no native addon today.
  - HDR needs no native code: the canvas's `toneMapping: { mode: "extended" }` with
    `rgba16float` (52-2).
- **52-13a. Why a 768² step costs 88 to 140 ms on the M4** (found by 52-13): the table in
  `docs/webgpu-plan.md` read 8.7 to 17 ms on the same machine. Profile surfaceHeight, advect
  dye, mix and carry heat stage by stage (`npm run stages`), find what grew, then fuse
  dispatches where stages run back to back. Portable: the web, the phone and both Macs gain.
- **52-13a-1. The carries read each face once a step** (thread "Speed up the solver's
  substeps"): carryCourant, which already built every cell's east and north face to find the
  largest, keeps them with the solve's P in `carryFaces`, and every carry in the planned
  substeps (the dye's shares, the mix, the heat, the liquids, the species, airGive) reads them
  there (`PREBUILT_FACE`, `prebuiltFaces` in `src/gpu/wgsl/fluid/shared.ts`) instead of
  rebuilding each from the ride, the solve's faces, the gap and the mobility in every substep:
  four loads a cell where there were about thirty-six. The same numbers bit for bit (lab,
  128², 40 steps of Classic pressed and rocked, plain and with a bubble: every field's bytes
  equal to main's). The surface's height (surfaceHeight.ts), which carries through faces of its
  own, the same way: its first substep keeps each face's Courant number and the rest read
  them (`surfaceAdvectOn`), also equal to the bit. No dispatch added. **Shipped** (this PR).
  `npm run substeps`.
- **52-13a-2. The surface's height as one float, and its carry through the dye's faces**
  (found by 52-13a-1): surfaceHeight's state is a vec4f for one scalar h, 64 B a cell a
  substep where 16 would do, lossless; and its advect rebuilds each face from hsP and the
  cells (`tfFace` in `src/gpu/wgsl/surfaceHeight.ts`, the recipe from before 18a-8, about 14
  loads a face), not the conserving faces the dye rides. The first is a pure saving; the
  second changes the surface's physics (it would ride the faces the liquid does), so it needs
  its own before and after.
- **52-13a-3. The split dye joined once** (thread "Speed up the solver's substeps"): the dye's
  two shares' carry wrote the joined dye in every substep though only the last one's was read;
  `splitJoin` writes it once after the last. **Shipped** (this PR).
- **52-13a-4. A check on what a step carries** (thread "Speed up the solver's substeps"):
  `npm run substeps` fails if a planned carry builds its faces again, or the lab's Classic
  plate asks more substeps or more carries than today's bars. **Shipped** (this PR). Its bars
  are today's, not a target: the thread on why the substeps rose lowers them.
- **52-13a-5. The Air's GPU counters for a 768² step** (thread "Speed up the solver's
  substeps"): a Metal System Trace of `npm run stages`, before and after 52-13a-1, to say
  whether the carries are bound by loads, bandwidth or latency before any fusion (B in the
  research note) or half-float work.
- **52-13a-6. The ferrofluid's carry through faces of its own, built once** (found by
  52-13a-1): phaseAdvect and its planned substeps (phaseAdvectPlan) still build every face
  in every substep, on their own rest gap (A.a.w), so they cannot read the carries'. A second
  face buffer written once a step would do for them what 52-13a-1 did for the rest; only
  looks with the ferrofluid pay it today.
- **52-13a-7. The oil ride line sits on its bar on main** (found by 52-13a-1): `npm run
  oilride`'s "the oil's colour stays in the oil" reads 99.0% against a bar of 99.0% and
  fails, on main c594a3fc as on the branch, in the cloud lab. Find which way it rounds and
  why the share fell to the bar.
- **52-13b. The Metal side-car, decided on the M5 Max** (found by 52-13): rerun `all.sh`
  there first. Only if the numbers earn it: an N-API addon drawing the plate into its own
  CAMetalLayer from the page's fields over an IOSurface, in steps: (a) the addon, the layer
  and the handoff with spatial upscaling as the proof; (b) temporal upscaling fed the
  velocity field; (c) hardware-traced bubbles and drops with the denoiser for traced
  caustics, behind Light → Physical. Never a port of the solver. Risks: a frame of latency
  in the handoff, several fields packed into one page frame, a Mac look the web lacks, a
  native build to sign.

- **52-13c. The plate drawn by rays on the Mac, as a library** (asked by the owner
  2026-11-28: hardware ray tracing and the MetalFX denoiser in the native app, bubbles, drops
  and foam walls as real shapes; thread "Ray-trace bubbles and drops with MetalFX
  denoising"). **Built, not yet shown by the app:** `mac/Sources/ChromaGlassRay`
  (`RayRenderer.swift` says what a frame is), driven by `cgray-probe` and held by
  `npm run raytrace`. A bubble is an exact sphere (an intersection function): soap film
  above the waterline, liquid against air below; the liquid's surfaces are meshes refitted
  from grids of heights in metres; the glass floor and the lamp under it are in the scene.
  Every law is 52-1's: `scripts/opticsmsl.mjs` rewrites the WGSL twin into Metal's language,
  so there is no third copy. A path follows one wavelength; the 16 bands are traced in
  strata that share their random numbers, so flat colour has no colour noise and a fringe
  is real. Web and phone are untouched. Measured on the M4 (10 GPU cores), shown at
  2560×1600, GPU ms a frame, medians of 60, over four runs with other threads' jobs waiting
  on the same Mac: `still` (half size, one path, frames averaged, no denoiser) 18 to 20;
  `low` (the same through the denoiser) 28 to 51, of which the trace 17 to 20 and the
  denoiser 9 to 33; `high` 85 to 188; `max` 274 to 615; `reference` 1100 to 1300. The trace
  holds steady from run to run and the denoiser does not (52-13i). So on this Mac `still`
  is 51 frames a second and `low` 20 to 36: an opt-in there, as planned, and the M5 Max
  decides the default (52-13b). All eleven lines of `npm run raytrace` pass on the M4. `scripts/rayscene.mjs` writes a
  solver's plate out as a scene (67 bubbles, stirred dye) lit for bright field, for dark
  field (only the lamp's place differs) and for dark field under gels, with the plate
  shader's close-up of the same square beside it.
  What its own check found, each fixed: a running mean kept in half floats sticks low
  (0.923 for 0.934); a sphere met from a far camera lost its surface to rounding; Metal
  will not hold triangles and boxes in one structure; and, by line 5 staying red through
  two runs, a path's end was put in place of the first surface's mirror image and not
  added to it, so no dome had ever shown a lamp and the picture was still a pretty bubble
  (after the fix the dome's colour is Airy's to 4e-4 of the brightest). What a review of
  the check found, each closed: a NaN among Metal's answers forgotten by the next finite
  one, a run with no Mac under it reading green, a Mac with no denoiser skipping line 6
  into green, a denoiser line that could not tell a denoiser from a running mean, Beer's
  law never asked of Metal, and a generator that could lose a function from both sides.
  **Judged with reelreader against the owner's foam film, and it does not win yet:** the
  illustrated index reads 0.41 on the bright-field reference picture and 0.40 on the
  dark-field one, where the plate's Foam Light close-up of the same square reads 0.21 and
  the film 0.18. The parts say why: no specks (0 and 3 a frame for the film's 449), one
  size of detail, flat fills in bright field. Dark field does match the film's edges (66%
  double lines for its 65%) and most of its glints (64 for 82). The rays draw exactly the
  scene they are given, and that scene is perfect spheres on level liquid: 52-13j, 52-13f
  and 52-13g are what the numbers ask for, in that order.
- **52-13d. The ray tracer live in the app.** The page's fields to the app each frame (the
  solver's SurfaceHeight, the dye, the bubble list, the satellites, the velocity as the
  denoiser's motion), the picture out through the Metal projector's surface
  (13-native-1b), a **Rays** setting beside Light with its tier and its lamp (bright field,
  dark field, gels: in the scene these are only where the lamps are and what colour), on
  the desk, the phone and MIDI. The way in is built: the Metal projector's frame door
  (`mac/Sources/ChromaGlassNative/FrameDoor.swift`, a WKURLSchemeHandler for
  `cgframe://frame/<route>`) routes by path, so the fields are a sibling route
  (`frames.route("fields", …)`), the page POSTs an ArrayBuffer to it with fetch, and the
  204 that comes back only when the closure returns is the page's backpressure; measured
  by that thread at 2 to 3 ms for 3.7 MB, and the fields are a tenth of that. Needs:
  the dye's depth settled (the plate's Classic light shows exp(-absorbance) as a display
  value, which in linear light is Beer's law with 2.2 times the dye; `rayscene.mjs --dye`
  says why, and 1 is what 52-2's Physical light should agree with); motion vectors, without
  which the denoiser cannot be judged on a moving plate (it has only been run on a still
  one).
- **52-13e. `npm run raytrace` on a Mac shard.** Today its lines that draw are run by hand
  under the Mac lock; CI holds only that the generated optics are current.
- **52-13f. The meniscus round a bubble.** The liquid's surface is level in the scenes so
  far and meets a bubble at a crease. The real surface climbs the bubble over a capillary
  length (2.7 mm), finer than the solver's grid: a finer mesh near each bubble, from the
  Young–Laplace profile, not from the grid.
- **52-13g. Foam cells as clipped spheres.** Bubbles pressed together are not spheres: each
  cell is its sphere cut by the planes it shares with its neighbours, with a film on each
  plane and a Plateau border of liquid where three meet (the double lines of the owner's
  foam film). The intersection function takes the neighbours' planes; "Rebuild the foam
  from real optics" has the borders' shape for the plate shader.
- **52-13h. One traversal for the strata that agree.** Each stratum's path is traced whole
  even where all of them go the same way, which is most pixels: follow one ray and split
  only where the indices part them. The trace is half of `low`'s frame on the M4.
- **52-13i. The denoiser softens what the rays drew.** On the solver's scene the denoised
  tiers are smooth and soft: rims lose their edge and the lamp's small mirror image in each
  dome is gone, at `low`, `high` and `max` alike. The check's numbers say the history is
  the suspect and not the filter: root mean square from the reference 0.127 for one raw
  frame, 0.041 for the denoiser's first frame, 0.063 after 32 frames of it, 0.034 for a
  plain running mean of the same 32. A temporal denoiser that gets worse with frames on a
  still plate is being handed something wrong: look first at the jitter's sign and units,
  then at the guides (depth, normal and albedo are the first surface's only, and most of
  this picture is seen through a refracting one). Its cost also moved between runs with the
  Mac under other threads' load (9 to 33 ms at `low`, 9 to 102 at `high`, 14 to 320 at
  `max`, for a trace that held within a tenth): measure it alone before any denoised tier's
  frame time is trusted on any Mac.
- **52-13j. The solver's satellites as spheres.** The scene has the bubble list's 67 and
  none of the satellite specks (`SATELLITE_MAX` 8192, a GPU buffer), and reelreader's read
  is that the picture has no small detail: 0 specks a frame for the film's 449. The tracer
  holds 16384 spheres and a speck is only a small one: read the buffer back in
  `rayscene.mjs` and hand it over, then in 52-13d's fields.
