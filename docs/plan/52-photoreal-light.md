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
- **52-2. The scene in linear HDR.** The setting Light (`lightModel`, a dial 0 to 1, default
  0, on the desk, the phone, the pins and MIDI): at 0 Classic, every pass's old arithmetic;
  above 0 Physical, the display writing unclipped linear light into the chain's half floats,
  the lens pass, the focus passes, the camera and the film stock working on that light, and
  one finish (exposure, a filmic curve that keeps a dye's hue and saturation and meets white
  at eight lamps, the encode, the dither). The dial places the curve's knee, so the lamp's
  white is shown from 254 down to 224 of 255. `src/gpu/wgsl/physicalLight.ts`,
  `src/lib/lightModel.ts`, `npm run hdr`; `npm run lightlooks` draws every look along the
  dial. **Shipped** (this PR).
- **52-2a. Where Light rests.** Decided (the owner left it to the project, 2026-11-28, after
  the films of six looks at 0, 0.5 and 1, `docs/judging.md` 162): the default stays 0, so
  Classic is untouched, and a look whose highlights clip in the app rests at 1, beginning with
  Milk Marble and Cyberpunk (34.8% and 4.05% of the app's pixels clipped at 0, none at 1; 0.2%
  and 0.15% at 0.5). Then every look measured in the app the same way (`scripts/looks.mjs`
  now reads the clipped share of the app's frame at both ends of a setting: `LOOKS_AB=lightModel
  npm run looks`, the Mac, 2026-11-29): at Light 1 every look clipped 0.00% but Foam Light
  (0.04%). A look rests at 1 when more than 4% of its frame clips at 0 (Cyberpunk's 4.05% in the
  films, the least yet called burning out) and the white cut is a highlight, not a ground meant
  white: Milk Marbling (63.9%), Cyberpunk, Soapy Mess (4.34%) and Crowd Plate (4.27%)
  (`src/presetsLight.ts`, laid last, after the owner's looks; `npm run plate` holds the list:
  each name still a look, at 1, and no other look above 0). Left at 0: Roy (37.6%, its white is
  the comic panel's paper), Foam Light (52-2f), and the looks under the line (Ferro Paint 2.14%,
  Magnet Garden 1.11%, Galaxy 0.99%, the rest under 0.8%). **Shipped** (this PR). Still open:
  52-4's surface reaches a look above 0 once it is on main, so these four then want their own
  before and after pictures again. Asked with it: Light is a look's setting today (a Go to a
  saved look sets it back to that look's own); if it should be the room's, it joins `RIG_KEYS`
  (lib/lookFade.ts).
- **52-2f. Foam Light's Light.** Found by 52-2a's sweep: Foam Light clips 17.4% of the app's
  frame at Light 0 (the ring light's reflections in its bubbles) and 0.04% at 1, its colourful
  share up from 81% to 87%. Its own checks (`npm run foamlight`, `npm run foamoptics`, `npm
  run satellites`, `npm run backfoam`) draw its settings against the owner's macro foam film, so
  it moves to Light 1 with the foam work, those checks run at both, not in 52-2a.
- **52-2b. Exposure.** `PHYSICAL_EXPOSURE` is 1, fixed. A dial, or the plate metered as a
  camera meters it (the mean under the lamp held at a set level, slowly), so a dark look
  and a bright one are both exposed for.
- **52-2c. The glare pyramid.** The camera's bloom is one blur of one size. From the
  half-float scene, a mip pyramid in `rg11b10ufloat` where the adapter renders it (its steps
  at white are too coarse for the picture, 1.8 and 3.6 levels, but not for a glare that is
  added), summed with a lens's falloff, so a highlight at eight lamps throws a wide veil
  and one at the lamp almost none.
- **52-2d. Most looks have no light past the lamp.** Found drawing the first look both ways:
  Classic's plate was 58.5% bare lamp and 0% brighter than it, so Light only moved its
  ground. What Light shows is the highlights a look has (Glitter, the side lamp, the thin
  film's sheen, a caustic's focus), which 52-4, 52-5 and 52-8 bring to the rest. The whole
  survey (`npm run lightlooks` on the Mac, 47 looks at 0.25, 0.5 and 1, 2026-11-28): 28 looks
  have more than 0.5% of the plate past the lamp at Light 1 (most: Home Movie, Chemical Clock,
  Mushy Mushy, Cyberpunk, Poster 1969, Soapy Mess, Acid Trip, Velvet Underground, Comet,
  Stardust Collapse), 7 are mostly bare lamp (Home Movie 85.5%, Roy 68.5, Classic 58.4, Milk
  Marble 50.4, Saffron Lace 42.4, Clock Glass 36.4, Crowd Plate 34.9), the mean falls 0.5, 2.0
  and 6.1 levels along the dial and the body of every look is 99.98% the same or more. Open:
  the lab's order did not carry to the app, where of six looks filmed only Milk Marble and
  Cyberpunk clipped; why, and the same measure taken in the app for every look.
- **52-2e. The dither's hash in integers.** Found by 52-2's check on the Mac: one picture
  finished by two shader programs (the lens pass's and the post chain's) was dithered
  differently at 24% of its channels, two of 76,800 by two levels, because the float hash
  (`fract(p * …)`) is chaotic in the last bit of a product a compiler may or may not fuse into
  the fract. With the dither's amplitude at nothing for one run, 2.5% of channels differed and
  none by two. `hashFinish` is now an integer hash (`src/gpu/wgsl/ditherHash.ts`, with a CPU
  twin), the same number in every program on every adapter; `npm run hdr` holds a third
  program to the twin bit for bit. Every look's dither is another pattern of the same noise.
  **Shipped** (this PR). Still to read: whether `npm run leandisplay`'s one byte on the Mac
  (red-cabbage's plate, classical-vibe's closeup, red on main 2026-11-28) was the same thing.
- **52-3. HDR and P3 out** (thread "Show HDR and P3 on screens that have them"): an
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
- **52-3a. The real headroom from the native app**: the Swift app (`mac/`) reads
  `NSScreen.maximumExtendedDynamicRangeColorComponentValue` (it moves with the brightness
  slider) and hands it to the page as `ScreenProbe.reported`, so the top is the screen's and
  not an assumed two stops; whether WKWebView's WebGPU keeps `toneMapping: 'extended'` at all
  is the first thing to measure there (with 13-native-7). On the M5 Max: whether two stops
  clips at full brightness.
- **52-3b. Colours wider than sRGB**: nothing in the scene is outside sRGB yet (every pass clamps
  light at none in sRGB primaries), so the P3 canvas shows the same colours. The thin film's
  interference, dispersion and the dyes' own spectra are wider; carry them in a wide space (or
  as negative sRGB) to the finish, which already encodes for P3.
- **52-3c. The stock and the camera toward the top**: after a film stock (its own shoulder
  meets white) and under a Classic camera finishing itself, an HDR screen shows the SDR
  picture. Give the stock's shoulder the screen's top, and route a Classic camera's frame
  through a finish that knows the screen.
- **52-3d. A frame copied in HDR**: while a copy is taken the wall goes SDR, so a recording
  matches the Air's. A recording or a stream in HDR (10-bit HEVC with PQ or HLG, which the
  M5 Max's encoder makes) would copy the extended frame instead; and the canvas's own frame
  read back headed on the Mac (a headless SwiftShader loses its device on a presented
  canvas's map, so `npm run hdrscreen` holds grabFrame's conversion on a texture).
- **52-3e. An 8-bit texture format beside the canvas's** (found in review): on an HDR screen
  the stage's format is half float for the session, so the camera's Classic scene, the
  projector's scene and its sources are half float too, held SDR or not: up to a level off the
  8-bit picture on those routes, and twice the memory and bandwidth for frames that never show
  HDR. Give the stage a `textureFormat` (the preferred 8 bits) for them and keep `format` for
  the canvas. Also: the recorder's and the cast window's holds are taken in an effect after the
  copy starts, so the first frame of a take on an HDR screen may be the extended one, clipped;
  take them where the capture starts. And the flash guard reads the HDR frame's light above
  white, so it dims an HDR screen more than an SDR one for the same look: decide which it
  should measure.
- **52-4 with 52-6. One surface per layer, and refraction by rays** (thread "Give every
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
- **52-4a. Bead domes and bubble caps in the surface.** The oil beads' mask dome (`dropLens.ts`)
  and the bubbles' discs (`airGeo`) still bend light by their own UV pushes; written into the
  surface as heights in metres they would refract through the same trace. Needs the bead
  mask's dome in metres (its `b / r` is in drop radii) and a bubble's cap where it is not a
  pancake spanning the gap.
- **52-4b. The back plate's lights through the front surface, per band.** Under Physical only
  the back plate's dye is decoded where each band's ray lands; its edge light, ring light and
  shadowgraph (read from `derived1`) follow the green ray. Measured on the black ground: the
  fringe reads 30 to 40% of Cauchy's; on the lamp's white ground 98%.
- **52-4c. The camera's views through the surface.** The closeup and the photograph keep their
  own optics (`surfOn` is the projector's only): the camera's refraction (`camera.ts`'s
  `off = n·(h·0.028 + bub·0.045)`) and the closeup's lens UV should trace the same surface.
- **52-4d. The wall's light traced through the real surface.** The caustic trace's 2D
  small-angle ray map reads the derive pass's path; it should read the surface's normals and
  thicknesses and run under Physical in the surface's binding (one buffer for both, or the
  display's ninth storage buffer where the device gives one).
- **52-4e. The Faraday lens law from the surface.** `faradayLight` (plateFaraday.ts) reads eta's
  Hessian itself; under Physical the surface already carries eta, so its gather and tilt could
  come from the surface's curvature and slope and the shaken dish refract its back plate too.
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
- **52-13v. Rays clearly better than the plate, then released** (asked by the owner,
  2026-11-29 7:48 AM PST, after the review sheet of the first films: "Let's continue
  developing the ray tracing before releasing it. There are a lot more features to add
  before it is clearly better than the current plates", and "Put the work in the plan").
  Until this item ships, Rays stays a development setting: its controls show only in a
  Mac app whose bridge can draw rays, or once a look has them on (the desk), and on the
  phone only while they are on (#1154), so the website, the downloadable app and the
  phone offer nothing that cannot draw. The work, in order, each a thread and a PR:
  1. **The picture first: what the review sheet lost.** 52-13q (the finish washes bright
     field out: mean luminance 0.91; a tone that keeps the dye's colour, then the plate's
     Brightness, Light and flash guard), 52-13t (a dark field that keeps the dye), 52-13w
     (the grain ring at the dish's edge), 52-13o with 52-13j (glitter flakes as small
     mirrors and the satellites as spheres, so the rays have glints and specks: none
     today against the plate's 192 a frame), 52-13l (the plate's framing and close-up).
  2. **The physics the plate has and the rays do not yet.** 52-13n (oil on water as two
     surfaces), 52-13f (the meniscus round a bubble), 52-13g (foam cells as clipped
     spheres, with the azure walls the owner chose for Foam Optics), the surface's heights
     from SurfaceHeight on every look that has one.
  3. **Motion and speed.** 52-13p (the denoiser on a moving plate, so `low` and above are
     showable), 52-13i (its softness; a plain running mean beat it, 0.0336 to 0.0631),
     52-13k (pooled reads), 52-13m (the picture into the wall as a texture), 52-13h, and
     52-13b (the tiers' times on the M5 Max at the wall's size).
  4. **Release.** 52-13r (rays on the show's own screen, not only the Metal projector),
     52-13e (the ray check on a Mac shard), and the native app as the download
     (13-native Gate A), since only it draws rays; then the controls are shown everywhere.
  **The bar, measured before release:** the same stirred dish filmed both ways
  (`node scripts/rayfilm.mjs`, the plate shader and the rays from the same fields), read
  by reelreader with `--liquid`, the rays under the default lamp at the `still` tier:
  colourfulness at least the plate's (53 on the 2026-11-29 film, the plate's dye glowing on
  black; on the lamp, bright field's like-for-like, 51; the rays 25 after 52-13q), glints a
  frame at least half the plate's (192; the rays 0), specks a frame from grain under 100
  (dark field 3,686, 301 after 52-13w), the illustrated index no higher than the plate's, and in dark
  field a dark-field index above 0.5 (-0.86 today). Then the owner's own pick on a review
  sheet of the two side by side, and his answers to 52-13s. A rays film that passes the
  numbers but not his eye does not ship.
- **52-13w. The grain ring at the dish's edge** (found by 52-13d's films): under dark field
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
- **52-13x. The flash guard reads the plate's picture, not the rays'** (found by 52-13q):
  with Rays on, the wall shows the rays' picture, but the guard's probe measures the
  plate's frame; the rays take the guard's gain (it is in the dimmer they are sent) but a
  strobe only the rays drew would not be counted. The app reports its picture's mean
  luminance over the bridge and the guard reads that while the rays draw. Parked with the
  rest of the guard's work (the owner, 2026-11-29: a show-start warning in place of a
  safety claim).
- **52-13y. Bright field's dye filling the frame as the plate's does** (found by 52-13q):
  with the finish the plate's, bright field's colourfulness (25) against the plate on the
  lamp (51) is the share of the frame the dye covers: the rays frame the whole 20 cm dish
  and its margin, the plate its own view. 52-13l (follow the plate's framing) is the step;
  measured after it on the same film, against `plate-lamp.mp4` (`node scripts/rayfilm.mjs`
  now films the plate on the lamp beside the plate as every look ships it).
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
- **52-13k. The rays' fields read from a pool, not a buffer each** (found by 52-13d):
  `src/engine/frame/rays.ts` reads the dye, the velocity and the heights through the
  solver's `readField`/`readSurfaceHeight`, which make a MAP_READ buffer each and write the
  solver's `sim` uniform for the downsample. Fine for one read in flight on a Mac, not how
  the show's readbacks are done: a pooled read like the Metal projector's
  (`src/lib/metalProjector.ts`), the three fields copied in one encoder, and the velocity
  sent as two channels on the GPU side rather than four cut to two on the CPU.
- **52-13l. The rays follow the plate's framing** (found by 52-13d): the rays show the
  whole dish from straight above (`RayFields.swift`, a camera a metre up), whatever the
  plate is showing: its zoom, the macro close-up, the turntable's spin, a second plate's
  throw. The header has three floats kept for it (the view's centre and span); fill them
  from the frame's view and frame the camera on them, with the lamps resized from the same
  geometry. Until then the close-up looks (Foam Light) show their foam smaller on the rays'
  wall than on the plate's.
- **52-13m. The rays' picture onto the wall as a texture** (found by 52-13d): each frame
  is finished to BGRA bytes in shared memory and pushed through `pushPixels:` (one copy,
  about a millisecond at 1280 × 720), because that is the wall's tested way in. An
  IOSurface the tone kernel writes straight into (`pushSurface:` exists) saves the copy
  and keeps the picture in half floats for an HDR projector (52-3).
- **52-13n. Oil on water as two surfaces in the rays** (found by 52-13d): when SurfaceHeight
  is live its h is sent as the one liquid surface over air. The tracer holds two layers
  (upper first, each with its media); the oil's layer over the water's, each with its own
  Cauchy index, is what the physics is and what the plate's Physical surface (52-4) draws.
- **52-13o. Specks and foam walls in the rays** (asked by the owner with 52-13d, "add all
  the follow up items"): beyond 52-13j's satellites as small spheres, the foam's thin walls
  (Foam Optics' 47b-16, the azure walls the owner chose 2026-11-29) are planes of soap film
  between cells with Plateau borders where three meet; that is 52-13g's clipped spheres,
  and it is the half of the owner's foam film the rays cannot draw yet. Take 52-13j first
  (the specks, cheapest win for reelreader's numbers), then 52-13g with the walls as films.
- **52-13p. The denoiser judged on a moving plate** (found by 52-13d): line 6 of `npm run
  raytrace` judges the denoiser on a still plate only, and 52-13i found its history making
  a still plate worse. With motion now handed over, a line that moves a scene by a known
  shift per frame and holds the denoised picture to the reference drawn at the shifted
  place says whether the motion's sign and units (previous minus now, traced pixels) are
  right; until it passes, the `low`, `high` and `max` tiers are on trust and `still` is the
  one to show.
- **52-13q. The rays' exposure against the plate's light** (found by 52-13d): the finish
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
- **52-13r. Rays without the Metal projector, and on the show's own screen** (found by
  52-13d): the rays draw only on the projector drawn by Metal. A rehearsal with no wall
  plugged in opens that window on the laptop's screen, which works; the show's own plate
  on the laptop stays the plate shader. Whether the performer wants the rays there too
  (a preview of the wall) is the owner's to say once the wall is judged.
- **52-13s. The owner's three questions, still open** (from 52-13c's page): bright or
  dark field for the live default (52-13d took bright field, after its film lost the dye
  under dark field), is the fast tier (`still`) showable, and does it beat Foam Light.
  Judged now on films of the live rays (`node scripts/rayfilm.mjs`).
- **52-13t. A dark field that keeps the dye** (found by 52-13d's film): under the rays'
  dark field the dye's wash is gone (colourfulness 3 to the plate's 62), because level
  liquid turns no ray into the lens; the plate shader's Dark Field keeps the dye by a
  fill under it. The real microscope's answer is the same: a dim bright-field fill beside
  the ring (or a diffuser's halo spilling inside the cone), so the dye reads as a dim
  colour and the rims ride over it. The same film's dark field also drew a wide grey ring
  of grain at the dish's edge (most of its 3680 specks a frame): the dish's wall bending
  the ring's light into the lens, traced at one path a pixel with the denoiser off on
  `still`. Line 7 of `npm run raytrace` reads dark field only for "lit, but little":
  a line for the dye under it, and one for the edge, come with this.
- **52-13u. A film of the rays that moves** (found by 52-13d's film): `scripts/rayfilm.mjs`
  stirs the lab's dye with a ring of twelve pushes and twenty steps, and reelreader read
  the plate film as frozen after 0.4 s and the ray films at a flow speed of 0.2 against
  real shows' 2 to 8. Its motion and the denoiser's (52-13p) cannot be judged on it: the
  scene wants a steady stir each frame (the lab's `vel` every step, as a pour holds one)
  and the 6 s at a show's pace. The same film read no glints in either ray film (121 a
  frame on the plate): the specks are 52-13o.
  Started 2026-11-29: `scripts/rayfilm.mjs` now pushes the same ring again before every
  frame (`--stir`, default 1) and steps four times a frame, as a show does at 120 steps a
  second filmed at 30; in the lab the dish's mean speed then holds at 0.0009 to 0.0011
  where it fell from 0.0006 to 0.0002 without. It films all three lamps and a grid of
  plate, bright, dark and gels. Shipped when reelreader reads its flow at a show's pace.
