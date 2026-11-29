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

**Quality tiers** (on the page): Max, High, Phone, Low, chosen by a short GPU test at opening
and moved by the governor; every tier draws the same physics with fewer samples, never a
different look. The film keeps its 16 bands on every tier: `npm run optics` measured 8 bands
under the anti-aliasing window 0.022 of the lamp off soap's colours, past its 0.016 bar, and
4 bands 0.046.
