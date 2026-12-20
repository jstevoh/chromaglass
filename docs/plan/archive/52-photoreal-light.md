# Archive: 52. Light and lens as a photograph sees them (asked 2026-11-28)

The closed items of [`docs/plan/52-photoreal-light.md`](../52-photoreal-light.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- **52-13d. The ray tracer live in the app.** **Shipped as an opt-in** (the owner,
  2026-11-29: "Ray traced bubbles are looking a little better. Let's push it out - but add
  all the follow up items to the plan"; thread "Ship ray-traced bubbles in the Mac app").
  A **Rays** setting beside Light (Off, Still, Low, High, Max: the tracer's tiers; on the
  desk's Camera section, the phone and MIDI) and **Rays Lamp** (bright field, dark field,
  gels). Off by default, so no look changes; the lamp defaults to **bright field**. Dark field
  was the first default (the foam work's choice, and reelreader found it draws a film's
  double-line edges), but the first film of the live rays (`node scripts/rayfilm.mjs`, on
  the Mac) lost the dye under it: level liquid bends no light, so the wash sent none to
  the lens (colourfulness 3 against the plate's 62; bright field 27, the bubbles lenses in
  the dye). Dark field is one step away on Rays Lamp.
  With Rays above Off, in the native Mac app, with View → Projector Drawn by Metal and
  the wall open, the page stops sending the plate's picture to that wall and sends the
  solver's state instead (`src/engine/frame/rays.ts`, the bytes `src/lib/rays.ts`): the
  surface's heights when SurfaceHeight is live, the dye as absorbance a metre, every
  bubble on the list as a sphere sitting in the liquid by its size, and the velocity as
  the plate uv the liquid moved since the last fields, over the frame door's sibling
  route `cgframe://frame/fields`. The app (`RayShow.swift`, `RayFields.swift`) lays out
  the whole dish from a camera a metre up, lights it with lamps sized from that geometry
  (a disc that fills the lens; a ring wholly outside it; azure and rose gels), hands the
  denoiser the liquid's motion in its pixels, traces, finishes to BGRA on the GPU
  (`RayRenderer.tone`, the probe's finish) and pushes it to the wall the page's frames
  go through. The dye's depth is settled as 2.2 times the solver's under Classic light
  and 1 under Physical (`raysDyeStrength`), so the rays' colour is as deep as the
  plate's. A Mac whose GPU does not trace rays answers in words and the wall keeps the
  plate. Held by `npm run raytrace` line 0b (anywhere: the body's length, a bubble's
  height) and line 7 (a Mac: the page's encoder read by the app's reader, every bubble
  back, motion in the denoiser's pixels, bright field lit and dark field lit only at
  rims). The owner's three questions on the 52-13c page (bright or dark field, is the
  fast tier showable, does it beat Foam Light) were not answered; the film above
  chose bright field and the tier is left to the performer. What it found, each an item
  in the open file: 52-13k to 52-13u.
- ~~**52-3. HDR and P3 out**~~ **Shipped**, not judged, taken as shipped 2026-11-29 (54h-2) (thread "Show HDR and P3 on screens that have them"): an
  extended-range `rgba16float` canvas in display-p3 where `(dynamic-range: high)` holds, the
  projectors, the stream and the phones staying SDR through 52-2's shoulder. Chosen by the
  screen's report (`src/lib/screenRange.ts`), not by whether `configure()` succeeds: the lab's
  browser keeps an extended P3 canvas on a screen that reports standard range, and the stage
  chooses SDR there (`npm run hdrscreen` line 5). The format is decided once per session (every
  pipeline is built for it); each frame the stage shows the canvas extended and in P3 only when
  the finish goes straight into it and nothing copies it (a recording, the Live Show, a TV, NDI
  Out, a cast window, a projector's pass, a draft render, a Classic camera finishing itself),
  otherwise in standard sRGB, which clamps exactly as the 8-bit canvas did. The finish toward a
  top of `screenTop` times white: the knee at the dial's share of the top, eight lamps meeting
  it, so with two stops at Light 1 the lamp sits at the screen's white and the body of a look is
  the SDR picture; Classic still cut at white; then sRGB into P3 primaries. With the fields unset
  the finish is the old one bit for bit (line 1), so every SDR screen, the projector's sources
  and the phone draw today's picture. The headroom is assumed at two stops (`HDR_HEADROOM`):
  the web reports none. **Shipped** (this PR); judged on the M5 Max (docs/judging.md §164).
- ~~**52-13s. The owner's three questions**~~ **Shipped**, not judged, taken as shipped 2026-11-29 (54h-2) (from 52-13c's page): bright or
  dark field for the live default (52-13d took bright field, after its film lost the dye
  under dark field), is the fast tier (`still`) showable, and does it beat Foam Light.
  Judged now on films of the live rays (`node scripts/rayfilm.mjs`).
- ~~**52-1**~~ **Shipped (#1107).** **The shared optics.** `src/lib/optics.ts` and its WGSL twin `src/gpu/wgsl/optics.ts`
  (`opticsWgsl(bands)`): exact Fresnel, Snell in 3D, Cauchy's dispersion for water, oil and
  glass, spectral bands to linear sRGB under the lamp, Airy's thin film over its own 16 bands
  with each band's fringes washed out by a Nyquist window, Beer–Lambert, and the
  `OpticsSurface` and `OpticsLight` types with a disc or ring light seen along a ray and a
  surface's mirror image of it. `npm run optics`. **Shipped** (this PR).
- ~~**52-2**~~ **Shipped (#1109).** **The scene in linear HDR.** The setting Light (`lightModel`, a dial 0 to 1, default
  0, on the desk, the phone, the pins and MIDI): at 0 Classic, every pass's old arithmetic;
  above 0 Physical, the display writing unclipped linear light into the chain's half floats,
  the lens pass, the focus passes, the camera and the film stock working on that light, and
  one finish (exposure, a filmic curve that keeps a dye's hue and saturation and meets white
  at eight lamps, the encode, the dither). The dial places the curve's knee, so the lamp's
  white is shown from 254 down to 224 of 255. `src/gpu/wgsl/physicalLight.ts`,
  `src/lib/lightModel.ts`, `npm run hdr`; `npm run lightlooks` draws every look along the
  dial. **Shipped** (this PR).
- ~~**52-2e**~~ **Shipped (#1109).** **The dither's hash in integers.** Found by 52-2's check on the Mac: one picture
  finished by two shader programs (the lens pass's and the post chain's) was dithered
  differently at 24% of its channels, two of 76,800 by two levels, because the float hash
  (`fract(p * …)`) is chaotic in the last bit of a product a compiler may or may not fuse into
  the fract. With the dither's amplitude at nothing for one run, 2.5% of channels differed and
  none by two. `hashFinish` is now an integer hash (`src/gpu/wgsl/ditherHash.ts`, with a CPU
  twin), the same number in every program on every adapter; `npm run hdr` holds a third
  program to the twin bit for bit. Every look's dither is another pattern of the same noise.
  **Shipped** (this PR). Still to read: whether `npm run leandisplay`'s one byte on the Mac
  (red-cabbage's plate, classical-vibe's closeup, red on main 2026-11-28) was the same thing.
- ~~**52-4**~~ (with 52-6) **Shipped (#1116).** **One surface per layer, and refraction by rays** (thread "Give every
  layer one real surface"): height, normal, liquid and film thickness and index per layer
  from each look's own physics, replacing dye-as-height; two interfaces by Snell's law
  through it, sampling the layer behind, the back plate or the lamp, with dispersion.
  **Shipped** under Light = Physical (`npm run surface`, 14 lines): a surface pass a layer
  (`gpu/surface.ts`, `wgsl/plateSurface.ts`) writes height (the top glass from the gap, the
  ferrofluid's domes, the Faraday wave), the oil's layer under it, liquid thickness, soap film
  nm, the water's index, slope and mean curvature; the display takes each layer's normal from
  it and traces the lens's ray by Snell at the top, at the oil's underside and out the floor,
  into the back plate Back Depth below, each band by Cauchy's law. Measured: a 5 cm cap 40.01
  /m against 2/R = 40 (worst 0.63%), a 0.4 mm wave 25.00 against A·k² = 25.27, the back disc
  through a top tilted 0.015 moved 1.479 px against Snell's 1.473, through oil tilted 0.05
  2.006 against 2.004, blue past red 0.252 px against 0.258. The surface shares binding 27
  with the caustic trace (the display is at its 8 storage buffers), so Physical draws no
  trace yet (52-4d).
- ~~**52-11**~~ **Shipped (#1104).** **Half-precision and subgroups** (thread "Turn on half-precision and subgroups"):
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
- ~~**52-13**~~ **Done (#1110).** **A native Metal renderer, scoped** (thread "Scope a native Metal renderer"): can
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
- ~~**52-13a-1**~~ **Shipped (#1137).** **The carries read each face once a step** (thread "Speed up the solver's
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
- ~~**52-13a-3**~~ **Shipped (#1137).** **The split dye joined once** (thread "Speed up the solver's substeps"): the dye's
  two shares' carry wrote the joined dye in every substep though only the last one's was read;
  `splitJoin` writes it once after the last. **Shipped** (this PR).
- ~~**52-13a-4**~~ **Shipped (#1137).** **A check on what a step carries** (thread "Speed up the solver's substeps"):
  `npm run substeps` fails if a planned carry builds its faces again, or the lab's Classic
  plate asks more substeps or more carries than today's bars. **Shipped** (this PR). Its bars
  are today's, not a target: the thread on why the substeps rose lowers them.
- ~~**52-13c**~~ **Shipped (#1124; the app draws it since 52-13d, #1144).** **The plate drawn by rays on the Mac, as a library** (asked by the owner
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
- ~~**52-13w**~~ **Shipped (#1163).** **The grain ring at the dish's edge** (found by 52-13d's films): under dark field
  and gels a wide grey ring of grain filled the frame, the brightest thing in it (most of
  the 3,686 and 4,011 specks a frame reelreader counted, and why its dark-field index read
  -0.86), and in bright field a brighter band in the same place. It was not the dish's
  wall: it was the ring lamp over the dish mirrored in the level liquid. The ring had been
  placed outside what the camera sees at its own height, but its mirror image stands as far
  under the glass as the ring is over it and so is seen through a narrower cone: it filled
  the band from half to seven tenths of the way to the view's corner. **Shipped** (with
  52-13q, this PR): the ring is placed past its image too (RayFields.lights, 1.15 (c + (c +
  a) z / H)); it still shows in a dome whose normal is 15 to 20 degrees off upright.
  `npm run raytrace` line 9 (dark field over clear liquid is black: lit 0.00). The film:
  dark-field specks 3,686 to 301 a frame, mean luminance 0.11 to 0.00, 99% of the frame
  black but the bubbles' rims. The dark field's index still reads -0.98 and colourfulness
  2: the dye is gone under it, which is 52-13t.
- ~~**52-13q**~~ **Shipped (#1163).** **The rays' exposure against the plate's light** (found by 52-13d): the finish
  took a fixed exposure (0.9 in bright field, 0.2 in dark), a shoulder of its own on each
  channel above 0.8 and the sRGB curve, and none of the plate's dials. The first film read
  bright field washed out (mean luminance 0.91, colourfulness 23 to the plate's 53).
  **Shipped** (this PR): the rays' finish is the plate's. Bright field is metered (the lamp
  seen through still, clear liquid is the white, as the plate's Lamp Ground draws it and a
  projector throws it), the curve is the plate's own toneCurve cut from physicalLight.ts's
  text into optics.msl with the Light dial's knee as an argument (`npm run raytrace` line 1
  holds Metal to the CPU twin on 21 colours), the encode is the plate's power of 1/2.2, and
  the plate's dimmer, the flash guard's gain folded in, rides to the app in a 16-byte tail
  after the spheres (`encodeRayFields` `finish`). Lines 7 and 8 hold it on the Air. What it
  measured on the 360-frame film (reelreader 0.2.4 `--liquid`): bright field colourfulness
  23 to 25, glints 0 to 1, mean luminance 0.91 to 0.96 (the ground now at the plate's lamp
  white: the plate itself on the lamp reads 0.84, colourfulness 51). So the wash that is
  left is not the finish: bright field is a white ground by its physics, and the rays show
  the whole dish where the plate is framed closer, so the dye is about half the share of
  the frame (52-13l). The bar's colourfulness of 53 is the plate's dye glowing on black
  (Lamp Ground 0); bright field's like-for-like is the plate on the lamp, 51.
- ~~**52-13a-2. The surface's height as one float**~~ **shipped (2026-12-06)** (found by 52-13a-1): `surfaceHeight`'s advected state is now scalar `f32` (`hState`/`scratchH`, 4 B/cell instead of `vec4f`, cutting height reads/writes 4×), while warm-start `p` stays undisturbed in `levels[0].state.y` across advection substeps (`src/gpu/surfaceHeight.ts`, `src/gpu/wgsl/surfaceHeight.ts`). Lossless: software WebGPU height hashes match `origin/main` `f1dfc482` bit-for-bit across thin/open, 60/30 Hz, add-seed, `setFromHost`, and `clear` (`p1=0befc1ee p2=c9444588 p3=be760eb9 p4=6a19d434`), `npm run surfaceheight` 5/5, `npm run onepass` 21/21; isolated Metal 768² `surfaceHeight.step` (`n=33`) `17.80 ms → 11.50 ms` (−35.4%). The second half (carrying through the dye's faces) is split to `52-13a-2b` below.
- ~~**52-13a-6. The ferrofluid's carry through faces of its own, built once** (found by
  52-13a-1)~~ **shipped**: `phaseFaces` (`src/gpu/wgsl/fluid/phase.ts`) builds the
  ferrofluid's east and north face velocities once a step (`vec2f`, on `A.a.w = REST_GAP`
  over `phaseVelT`, `hsFlow`, `sq` and `mob`) into `phaseFaces` (`FluidFields.ensurePhaseFaces`,
  allocated lazily only for ferrofluid thin-gap looks, prepared ahead when `open.phase &&
  open.thinGap`), and `phaseAdvect` / `phaseAdvectPlan` read them via
  `prebuiltFaceWith('A.a.w', false)` instead of rebuilding every face in every substep.
  Check update owed: `scripts/substeps.mjs` (`REBUILD_OK` swaps `phaseAdvect`,
  `phaseAdvectPlan` for `phaseFaces`, and asserts `phaseAdvect` / `phaseAdvectPlan` read
  prebuilt faces). Isolated 768² `runPhasePlanned` on Metal (`m=33`): 99.67, 86.06 ms →
  71.26, 77.03 ms; `samelook` 0.00% across all 6 looks, `ferropress` 7/7, `ferrohold` 5/5,
  `ferrodrag --thinoff` 5/5, `ferrokick` 2/2, `ferrorest` 6/6, `spikes` 7/7.
- ~~**52-13a-2b. Carry the surface's height through the dye's faces**~~ **shipped (2026-12-06)** (split from 52-13a-2): `surfaceAdvect` on a thin gap (`U.parity > 0u`) now reads the conserving face velocities `carryCourant` writes to `carryFaces` (`1` load/face instead of rebuilding `tfFace` from `hsP`, `sq`, `mob`, and `vel`, ~14 loads/face) and stores each cell's scaled, clamped east/north Courant numbers in `faces` (`vec2f`) for `surfaceAdvectOn` (`src/gpu/wgsl/surfaceHeight.ts`, `src/gpu/surfaceHeight.ts`, `src/gpu/fluid/passes.ts`); `surfaceAdvectOn` now binds only `[u, src, dst, faces]` (no unused `vel`/`carryFaces`/`sub` bindings). Isolated Metal 768² `surfaceHeight.step`: `n=1, level=off` `2.490 ms → 0.918 ms` (−63.1%), `n=33, level=on` `6.423 ms → 5.702 ms` (−11.2%); `npm run surfaceheight` 5/5, `npm run substeps` 13/13, `npm run surface` 14/14, `npm run caustics` 10/10, `npm run samelook -- --looks classic,roy,ferro-paint,lava-lamp,soap-film` all ok (`0.00%` pixels past 2); 256² `thinGap=1` 120-step throwaway run conserved total `h` (`relErr=0.0000%`, `hRms=0.0002mm`, Physical `mean=0.000/255`, Caustics `mean=0.052/255`). Check owed: `52-13a-2c` below.
- ~~**52-11b**~~ **Shipped (order-free sum, this PR; subgroup fold split to `52-11b-2`).** **The projection's plate mean by subgroup, after an order-free sum.** Folding
  `divTiles`/`divFold` by subgroup moved the lab's seeded plate by up to 3 levels in 63
  channels after 24 steps; re-associating the same sum on the old tree moved 36 by up to 3.
  The mean is a small difference of large sums and its last bits steer the closed plate's one
  free mode, so the solve keeps the tree's order until the sum's answer does not depend on
  the order (fixed point, or a compensated sum both paths share). `wgsl/fold.ts` says why.
  *Shipped (this PR):* `divTiles` and `divFold` (`src/gpu/wgsl/fluid/pressure.ts`, `DIV_FIXED`)
  now accumulate `divRaw` in 80-bit `vec4i` fixed point (four 20-bit signed limbs, LSB
  `2^-48`, `divPartials` buffer `DIV_GROUPS * 16` in `src/gpu/fluid/core.ts`), normalising
  carries into canonical form before converting once back to `f32` at the end of `divFold`.
  Measured on Metal (M4): re-associating the tree (`i+s` vs `2i+(2i+1)`) on the seeded 24-step
  plate moved `most 1, 44 of 262144 channels differ, stats worst 1.15e-3` on `origin/main` vs
  `most 0, 0 of 262144 channels differ, stats worst 0.00e+0` after (and `0 of 262144` / `0.00e+0`
  against `foldWgsl` `subgroupAdd` in a scratch harness); `npm run wgsl` (`285 shaders`),
  `npm run gpufeat` (`0 of 262144 differ`), `npm run heldpress` (`12/12`, thick-gap `|Γ|/∮|u|`
  `8.88e-6 -> 4.09e-6`), `npm run foldzero` (`43/43`).
- ~~**52-9a. The Classic camera's defocus by the thin lens under Light Physical.**~~ — **Shipped, #1612.** Classic
  (Lens Type 0, every look's default) blurs a disc of `abs(h − focus) · aperture · 9` px
  whatever the framing, plus `length(rad) · aperture · 1.2` toward the corners at any depth
  (`src/gpu/wgsl/camera.ts`, `U.lensMode < 0.5`). Under Physical it is to be its own lens's
  (`lib/lens.ts`'s `classic`, 50 mm f/4 on 36 mm, the Aperture dial setting N as on every
  physical type, the shot's zoom its m), as the physical types are; Light Classic keeps it
  bit for bit. *Check: `npm run thinlens`, red on main, in `checks.json` as
  `--owed=classic`; the build takes the id out.* Pass mark, under Physical with the Classic
  camera at 768 (dots on the floor, Focus the defocus, each within 15% or 0.75 px): 4 mm at
  zoom 1 blurs 1.22 px, 4 mm at zoom 2 4.04 px, 2 and 4 mm at zoom 4 5.98 and 11.96 px, 4 mm
  at zoom 8 31.5 px, and at the Aperture dial's 0.5 (f/4) 4 mm at zoom 2 2.02 px; the plane
  in focus as sharp in the corner as the middle within 0.5 px. Held always: the
  Standard camera on the same law (the control; main 8.91 and 16.97 px against 8.55 and
  17.09, 2.21 against 1.75) and Light Classic's old blur over 8 px at both zooms. Main
  (SwiftShader): 10.08 px at every zoom, 5.33 at the dial's half; the corner 1.41 px in focus. The lab hands the camera the shot's
  zoom (`cameraZoom`), as the painter does.
- **52-13a-2c. Check that `surfaceAdvect` reads `carryFaces` and conserves `h` on a thin gap** (shipped 2026-12-14, #1591; it was owed by `52-13a-2b`): two lines in `scripts/substeps.mjs` read the thin branch of `surfaceAdvect` itself (the whole `let f = carryFaces[...]; ve = ...` assignment, nothing setting `ve` again after the off-thin `else`, `surfaceAdvectOn` reading only the kept Courant numbers) and refuse five made copies of the kernel that do what the old path did (branch never taken, load kept but the velocity texture read, load kept and thrown away, `ve` reset after the branch, the load only in a comment). Part (d) of `scripts/surfaceheight.mjs` runs a thin-gap plate (128², 120 steps) on today's kernel and on a control lab whose thin branch is never taken: h kept within 0.1% in both (`0.000002%`), the oil's centroid carried `+0.0598` of the plate in both (a carry that reads the faces and drops them moves `+0.002`), and the two differ by `0.261%` of h (band 0.03% to 2%). The skeptic's first finding (a check that only asked "differs from the control" passed a zero-face carry at 62%) is why the centroid and the upper bound are there. **Open 52-13a-2d:** the control is the velocity-texture path, not the pre-52-13a-2b Rhie-Chow rebuild from `hsP`, `sq` and `mob` (that code is gone); a thin-gap run on a solve with a pressure-driven face the texture cannot see (a pinched film) would tell the two rebuilds apart.
- ~~**52-13j. The solver's satellites as spheres.**~~ **shipped (this PR):** `encodeRayFields` (`src/lib/rays.ts`) takes `satellites` (`Float32Array`, eight floats a speck, `Sat`), writes each live speck after the bubble list at `(x - 0.5) * dish`, `(y - 0.5) * dish`, `bubbleCentreZ(r, depth)` and its own radius in metres with the bubble film constants, and sets the header sphere count to bubbles + live specks; `PlateSatellites.read` / `PlateGlint.readSatellites` (`src/gpu/satellites.ts`, `src/gpu/glint.ts`) read the buffer back on frames `raysFrame` (`src/engine/frame/rays.ts`, called from `src/engine/frame/draw.ts`) sends. `npm run raycontract -- --owed=oil,wall` passes lines 1, 2 and 4b (128 bubbles + 8192 live specks = 8320 under `RayRenderer.maxSpheres` 16384); Mac `npm run raytrace` line 7 with a body carrying specks stays owed. The scene has the bubble list's 67 and
  none of the satellite specks (`SATELLITE_MAX` 8192, a GPU buffer), and reelreader's read
  is that the picture has no small detail: 0 specks a frame for the film's 449. The tracer
  holds 16384 spheres and a speck is only a small one: read the buffer back in
  `rayscene.mjs` and hand it over, then in 52-13d's fields.
  *Check (2026-12-13, 50r-2b): `npm run raycontract`, red on main, in `checks.json` as
  `--owed=specks`; the build takes the id out.* Pass mark, in node: `encodeRayFields` takes
  `satellites`, the buffer read back whole (eight floats a speck, `Sat`; `raysFrame` takes a
  read of the glint pass's buffer as a fifth argument, `specks`), and each live speck
  is a sphere of air at its place in metres, its own radius in metres (not a share of the
  dish), sat by `bubbleCentreZ` at the body's dish and depth, a dead one none, the bubbles
  first, in the encoder and in the live call; 128 bubbles and 8192 specks all go, under the
  tracer's 16384. Main: 3 spheres for 3 bubbles and 4 live specks.
- **52-2f. Foam Light's Light.** — **Shipped** 2026-12-17, #1655 (`docs/plan/log/2026-12/17-ag-waiting-prs-lenstypes.md`). Found by 52-2a's sweep: Foam Light clips 17.4% of the app's
  frame at Light 0 (the ring light's reflections in its bubbles) and 0.04% at 1, its colourful
  share up from 81% to 87%. Its own checks (`npm run foamlight`, `npm run foamoptics`, `npm
  run satellites`, `npm run backfoam`) draw its settings against the owner's macro foam film, so
  it moves to Light 1 with the foam work, those checks run at both, not in 52-2a.
  - **Check coverage shipped; Foam Light kept at Light 0 (2026-12-16, this PR):**
    - App sweep (`LOOKS_AB=lightModel LOOKS_ONLY=foam-light npm run looks`, Metal Air): `flat 19%→19%`, `colours 94%→94%` (>= 81%), `clipped 3.06%→0.11%` (< 1%).
    - `npm run foamlight`, `npm run foamoptics`, `npm run satellites` (B), and `npm run backfoam` now run at both Light 0 and Light 1 with bars unchanged:
      - `npm run foamlight -- --part=look`: all passed at Light 0 (`41.0% → 46.3%` lit, `55.4% → 47.0%` black) and Light 1 (`41.0% → 46.3%` lit, `55.4% → 47.0%` black); `--part=cords` passed (`19` of `19` cells kept).
      - `npm run satellites -- --part=rest`: B passed at Light 0 and Light 1 (`display rgba16float flipped aux share lean xpqh`); `--part=population` passed (`4096` of `4096` alive, `100.0%` clear, `0.0%` in oil vs `25.0%` without push).
      - `npm run foamoptics`: A, C and D (`11.3% → 90.9%` azure, `47.2% → 2.0%` black, `2.9%` borders `100.0%` blue `0.0%` rose) passed at Light 0 and Light 1; B failed 4 lines at both Light 0 (`centre (223.2, 239.6)` vs `(333.0, 295.3)`, `ground 42` vs `liquid's 0`, `outline 223 px` vs `120.5`, `ring 25 px / 223 = 0.112`) and Light 1 (`centre (223.1, 239.5)` vs `(333.1, 295.5)`, `ground 41` vs `liquid's 0`, `outline 223 px` vs `120.5`, `ring 26 px / 223 = 0.117`).
      - `npm run backfoam`: C and D (`47.2%` near black, `40.5%` lit vs `0.0%` control) passed at Light 0 and Light 1; E and F failed at Light 0 (`19ak-42d`: `law 0.117` vs `back sharp 0.152`, `Focus A -0.30: law 0.126` vs `both soft 0.160`; cell box fit passed `k 0.88`, `0.016`/`0.033` <= `0.06` rms) and failed all three lines at Light 1 (`law 0.157` vs `back sharp 0.186`; cell box fit `best k 0.92`, min `0.175` / `k=1` `0.176` > `0.06` rms because `lin` decodes `2.2` gamma while Light 1 runs `toneCurve`; `Focus A -0.30: law 0.163` vs `both soft 0.199`).
    - Per 52-2f's bar, Foam Light stays at Light 0 (`src/presetsLight.ts` unchanged) until `backfoam` E/F and `foamoptics` B pass at Light 1.
- ~~**52-2c. The glare pyramid.**~~ — **Shipped (this PR).** The camera's bloom is one blur of one size. From the
  half-float scene, a mip pyramid in `rg11b10ufloat` where the adapter renders it (its steps
  at white are too coarse for the picture, 1.8 and 3.6 levels, but not for a glare that is
  added), summed with a lens's falloff, so a highlight at eight lamps throws a wide veil
  and one at the lamp almost none.
  *Where it stands (2026-12-13, PLAN 50r):* 38q-1b (#1504) built the pyramid, fitted to the ISO
  9358 power law, for the physical camera types; the Classic camera (Lens Type 0, every look's
  default) still blooms by eight taps over a 0.268 knee under Light Physical too. *Check:
  `npm run glarelight`, red on main, in `checks.json` as `--owed=classic`; the build takes the id
  out.* Pass mark, under Physical with the Classic camera: an even field kept within 0.5%; a slide
  all under the old knee spreads over 0.1% of its light and keeps it; the share of the moved
  light past a tenth of the frame within 25% of Standard's. Held always: Standard's glare as the
  control, and Light Classic's old bloom (the looks' default). Main (SwiftShader): Classic under
  Physical keeps 1.3908 of the even field's light, moves 0.00% of the dim slide's, 0.00% past a
  tenth (Standard 17.12%); Standard 1.0000 and 2.21%.
  *Shipped (this PR):* Classic under Light Physical (`U.lensMode < 0.5 && !physicalOn()` keeps the
  8-tap knee bloom on Light Classic bit for bit) runs through the ISO 9358 veiling-glare mip
  pyramid (`src/gpu/camera.ts`, `src/gpu/wgsl/camera.ts`), keeping `rgba16float` (`rg11b10ufloat`
  measured on Metal: `0.9923` even field keep / `-0.77%`, past the `0.5%` bar due to 10/11-bit
  mantissa truncation across mip passes). `npm run glarelight` 5/5 on Metal (even 1.4489 → 0.9998;
  dim moved 0.00% → 2.02%, kept 1.0014; white square past 0.05/0.12 0.00%/0.00% → 40.32%/24.74% vs
  Standard 36.53%/21.69%); `--owed=classic` removed from `scripts/checks.json`. (`lenstypes`
  38q-1 Classic control move owed: `scripts/lenstypes.mjs:226` sets `lightModel: 1`.)
  - 2026-12-17, #1655: `lenstypes` was red on main from #1641's merge until this control moved.
