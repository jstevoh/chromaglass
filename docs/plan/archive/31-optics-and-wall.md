# Archive: 31. Optics and the wall: what Boris FX Continuum showed (2026-10-11)

The closed items of [`docs/plan/31-optics-and-wall.md`](../31-optics-and-wall.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## 31p. Polarised light: the owner's photograph of dishes between polarisers (2026-11-14)

~~**31p-1** Polarisers, Analyser, Quarter Wave, Birefringence~~ (shipped; story in
`docs/plan-shipped.md` §31p-1; `npm run polar`).

## 31s. The surface is drawn from the dye, not traced from the liquid (2026-11-22)

- **31s-1. The liquid's surface height as a solver field.** **Shipped.** A height field h (the oil layer's
  thickness over the water, and the water's own free surface) advected by the flow and levelled
  by the thin-film (lubrication) equation: dh/dt + div(h u) = -div( h^3/(3 mu) grad(p) ), with
  p = -sigma lap(h) + rho g h. Surface tension pulls a drop's edge into a meniscus whose width is
  the capillary length (about 2 mm for oil on water, sqrt(sigma/(rho g))); gravity levels a
  wide pool. Interfacial tension between oil and water sets the contact shape where the phases
  meet (the phase field already knows where). *Measure (lab):* a still lens of oil keeps the
  meniscus profile set by the capillary length (within 10%); a sine ripple of wavenumber k on a
  layer h0 decays on tau = 3 mu / (h0^3 (sigma k^4 + rho g k^2)) (within 15%); mass of h is
  kept to 0.1% over 600 steps (`PW_WEBGPU=1 npm run surfaceheight`).
- ~~**31s-8. The flower's second life: four texels a cell.**~~ **Shipped** (`npm run flower`).
  #933's dense stencil still drew the flower at headed 2x Chrome on Galaxy at tier=local: its
  taps sit a cell apart (logicalGrid 192) but the dye is 768², four texels a cell, and each tap
  read one texel, so a rim thinner than a cell was copied at every tap offset. Each tap now reads
  its cell's mean (`cellDensity`, 3x3 bilinear sub-taps), the air is read as missing dye held to
  the middle's density (`heldAt`, `AIR_HELD`) and the slope and ∇² are weighed by the dye under
  the pixel, so `airNear`'s flattening is gone. `npm run flower` reads the comb (what a one-cell
  box leaves of the slope and ∇² near a rim) on a ring, a disc and a bubble: build 0.04 to 0.08
  against a point-read control of 0.33 to 0.35 (bars 0.10 and 0.3). Every harness that films the
  plate (recorder, film, showreel, sitefilms) runs it first and refuses to record a build that
  fails; `FILM_ALLOW_FLOWER=1` films anyway for a private take, flagged in the log.

## 31p. Polarised light: the owner's photograph of dishes between polarisers (2026-11-14)

~~**31p-3** Dish Stress: the moulded dish's own stress in series with the liquid~~ (shipped;
story in `docs/plan-shipped.md` §31p-3; `npm run polar`).

## 31s. The surface is drawn from the dye, not traced from the liquid (2026-11-22)

- **31s-14. ~~Every film refused: the flower gate's control and its path measure went blind with 38u-10~~** shipped 2026-11-28. Found filming 51c-2 on main c9cfd74: `npm run flower` read the path (.z) at exactly 0 on the owner's Mac and the point-read control no worse than the build, so `flowergate` refused every film. Two faults, both from 38u-10 (#1037). The projector's derive pass reads cells through `cellDye` (wgsl/dyeIndex.ts), which kept its own copy of the cell's footprint, so the control's one cut in `cellDensity` reached only the camera's reader (control slope 0.058, the build's, against 0.3 needed); and the dye's index is real at Dye Index Boost 1, a path slope near 1e-6 that a half float flushes to 0 on the Mac and keeps as dust in the cloud lab (band sums 0.0 to 0.1). Now one `cellSide` (plateSlope.ts) serves both readers, the path is measured at x3370 (holeline's INDEX_LIT, the old stand-in), and the "sees the rim" line needs band sums over 1, not over 0. `npm run flower` 2 FAIL (cloud) -> 9/9: control slope 0.348 ring, 0.339 bubble; build path comb 0.058 ring, 0.050 disc and bubble.
- ~~**31s-1a. The height field is paid for before anything draws it**~~ **Shipped** with 31s-2
  (2026-11-28): the whole-grid pack into the display's binding 27 is gone (that binding is the
  traced light now), and the derive pass reads the height for the traced path's oil every frame
  (`SURFACE_PATH_WGSL`), so the step has its reader.
- ~~**31s-2. Light traced through the surface, gathered on the wall.**~~ **Shipped** (2026-11-28,
  `npm run caustics` 10/10; with 48b and 47j's projected half). The derive pass's whole-column path
  (`.w`), its oil now from 31s-1's height (dn h, bilinear) and not the view's share, is turned into
  a mesh of landed rays, x + dz grad(OPL), one vertex a cell; each triangle carries its plate area
  over its wall area, gathered ones splatted with a tent so a focus or a fold keeps its light;
  spread by the lamp's disc (half angle 0.02 rad, so a caustic past dz is no sharper than
  dz * 0.02); read by the display as `wallLight0/1` in place of the first-order `defocusShadow`,
  which stays as the fallback while the pipelines build and for a projector source with its own
  Focus. Focus's middle traces nothing (no look changes there); the dial's throw keeps the old
  law's strength where the map does not fold (`PROJECTOR_DEFOCUS_METRES` 0.183). Measured: a flat
  path even to 0.000%; light kept to 0.003%; a plano-convex lens of Rc 6.85 mm, dn 0.137 peaks at
  47.5 mm against Rc/dn 50 mm, its light all kept at focus; a ridge's folds at 0.38 s against
  0.40 s; three domes of 1, 2 and 4 cells light three peaks; a ripple follows 1/|1 - c sin kx|
  to 5.3% and folds between c 0.9 and 2, its fold pair 9 texels apart as the law drawn through
  the lamp's disc has it; the back plate traces in its own half; the derive pass writes a 0.4 mm
  oil cap as 0.0274 rest gaps (dn h / gap exactly); and the display drawn with the trace differs
  from the first-order fallback on 9.1% of a dyed plate. The old law fails 5 of the 9 as a
  control. The first films on the owner's Mac (Oil & Water at Focus 0.6 and 0.8) showed the oil
  bodies' meniscus, 31s-1's 1.5 mm of oil over a cell or two, bending its rays about 0.5 rad and
  the trace throwing them 15 to 44 mm across the plate as streaks, the drops left black and
  smudged: a ray bent past the head lens's aperture (`PROJECTOR_NA` 0.25, plateTransmit's
  DROP_NA) now carries no light, each ray the share of the lamp's cone inside it, a triangle the
  least of its corners' (a pancake of oil keeps 0.9800 of the plate's light against 0.9797
  predicted, and nothing lands past where a passing ray can, line 10). The ripple's law is now
  drawn as the trace draws each part (drawn triangles at texel centres, splats as tents): 4.8% in
  the cloud, where the first target read 5.3% and the Mac 6.4%. Small drops still went black at 0.6 in the second films: 31s-1
  seeds its 1.5 mm of oil over the share's edge of a cell or two, steeper than a real meniscus,
  which between two glasses is about half the gap round, so the path now reads the height through
  a tent half a gap each side (`MENISCUS_METRES`); in the lab at a 512 grid small drops then light
  as lenses at 0.6 and, far past their own short focus at 0.8, draw a dark disc ringed by their
  spread light, as a strong bead does on a projector. `npm run nolight`'s turnover (lines 7 and 13) is now asked either side of the middle
  (Focus 0.56 against 0.44), where the traced map is linear: at 0.8 against 0.2 the oil turned
  over at 75% (3761 of 5010), the trace moving light rather than flipping it pixel for pixel; at
  0.56/0.44 4057 of 4074. A glycerine pour's sharp edge throws its rays wider than its ramp even
  there, so its pixels at the edge are dark both sides (714 of 1464 at 0.8 to 1.1 R), as a real
  shadowgraph of a sharp interface draws: line 13 asks the turnover inside 0.8 R (975 of 1018)
  and that no pixel anywhere is brighter both sides (0). Not yet replaced (each an item below):
  the in-focus pupil loss (31s-2b) and the dense slope stencil (31s-3).
- ~~**31s-2f. `npm run caustics` line 7 (ripple) on Metal**~~ shipped 2026-11-28. The ripple read
  6.1% against its 6% bar on the owner's Mac and 4.8% in the cloud because the trace's light hung
  on how each GPU rounds: the sampler that read the path (free to filter a half-float texture at
  16 bits), the sub-texel grid a rasteriser puts corners on before it interpolates a splat's tent
  (a sixteenth of a texel in SwiftShader: a CPU copy of the trace matched the cloud's light to
  0.1% only with corners rounded to it), and which of two neighbouring cells covers a texel
  centre that grid moves across. The trace now reads the path with four textureLoads mixed in
  f32, weighs each tent from the texel's own centre, and draws each triangle as its box with the
  centres it holds chosen exactly in the fragment stage (shared edges tested in one order, ties
  to the left). Line 7: Mac 6.1% to 5.0%, cloud 4.8% to 4.7%; caustics 10/10 on both; the bar
  stays 6%. Still owed from it: the one black frame at Focus 0.8 (3.17 s into branch2-f08), with
  31s-2d.
- ~~**31s-2g. The ripple's last points are the path's half floats**~~ shipped 2026-11-28. The
  derive pass writes the path a second time into an r32float target of its own (DeriveOut,
  src/gpu/wgsl/caustic.ts), which the trace reads; the display keeps the rgba16float layer. The
  lab's hook hands the trace f32. `npm run caustics` line 7 in the cloud 4.7% -> 2.4% (the f64
  replica's 2.3%), and line 9 now fails a path read back as halves (1160 of 1160 cap texels with
  the target quantised to f16, 40 of 1160 without). `npm run nolight` line 13 1.37 before and
  after: 31s-2h is not the precision. The found item (S, found building 31s-2f):
  The derive pass holds `.w` in rgba16float, and the light is the path's second difference: a CPU
  copy of the trace reads line 7 at -2.3% with the path in f64, -4.7% with it truncated to halves
  as the lab writes it, and -7.2% rounded to nearest as a GPU writes a half. So the line passes on
  the lab's truncation, and the app's real light carries a few percent of texel-scale grain where
  rays gather. Fix: the derive pass writes the trace an r32float path beside `.w` (textureLoad
  needs no float32-filterable), and the lab hands it f32.

## 31f. Lens Type: real projector and camera lenses (asked 2026-10-31)

- ~~**31f-1. One lens model (after 31a).**~~ **shipped (this PR)**: `src/lib/lens.ts` turns a Lens Type and its dials into uniforms read by both `src/gpu/plateUniforms.ts` (`lensToPlateUniforms`, carrying 31a/51b's `focusBoxPx`, `lensStop`, and `cameraOn`) and `src/gpu/camera.ts` (`lensToCameraUniforms`). In the camera pass (`src/gpu/wgsl/camera.ts`, `cameraFields.ts`), non-classic lenses compute thin-lens CoC from real liquid height in millimetres (`SurfaceHeight`, drops' domes in the 2 mm gap, ferrofluid spikes up to 4 mm encoded in `aux.z` when `cameraOn > 1`), map `chromatic` to glass Abbe number `V`, apply Brown–Conrady distortion / rectilinear or equidistant mapping, and replace the fixed `0.6` vignette with linear-light `cos^4(theta)` times cat's-eye pupil overlap; the default `'classic'` type preserves today's pixels bit for bit. (Check owed: permanent `npm run` check for thin-lens blur width, Brown–Conrady distortion, `cos^4(theta)` × pupil falloff, and `'classic'` bit identity; verified in `scratch/lens-check.mjs` 7/7.)
- ~~**31f-2. Projector Lens Types.**~~ **shipped (this PR)**: `src/lib/lens.ts` (`PROJECTOR_LENS_SPECS`, `lensToPlateUniforms`, `lensToProjectorUniforms`) and `src/gpu/projectorLens.ts` (`PlateProjectorLens`, `src/gpu/wgsl/projectorLens.ts`, `projectorLensFields.ts`, wired through `src/gpu/plate.ts` and `plateUniforms.ts` into `WebGPUOutput`) implement the five projector lens optics on the projected show (`renderStyle !== 'photo' && !cameraOn`): **Classic overhead** (`legacy: true`, `320 mm` head triplet over `285 mm` stage, `32×16 mm` condenser pupil, bit-for-bit identical default); **Fast** (`300 mm f/2.0`, `150×150 mm` pupil widening 31a/51b `focusBoxPx` and `backBoxPx`, plus `cos^4 θ · P(θ)` falloff); **Dome fisheye** (`120 mm f/2.8` equidistant `r = f·θ` projection, Miyamoto `cos^1 θ · P(θ)` falloff, routed through `WebGPUOutput` for `31b`'s warp grid); **Vintage singlet** (Schott N-BK7 crown `n_d = 1.51680`, `V_d = 64.17`, `f = 280 mm f/4.0`, Petzval `|R_P| = n_d·f = 424.704 mm` corner softening via `DISC48`, lateral CA from `1/V_d`, `cos^4 θ · P(θ)` falloff); and **Prism attachment** (5-facet Schott F2 wedge prism `n_d = 1.62000`, `V_d = 36.37`, `A = 10°`, symmetric minimum deviation `δ(λ) = 2·asin(n(λ)·sin(A/2)) − A` within `0.57 %` of `(n − 1)·A`, red-to-blue dispersion matching `V_d`, 7-tap optical blur, rotatable via `prismAngleRad`, light-conserving across facets). Picker/dial/cord UI (`Lens Type`, `f-number`, `distortion`, `dispersion`, `prism` turn) remains in `31f-4`; dome grid remains in `31b`. (Check owed: permanent `npm run` check for all 5 projector lens types, datasheet prints, prism δ within 2 %, and V_d dispersion ratio; verified 9/9 on WebGPU via `scratch/projector-lens-check.mjs`.)
- ~~**31f-3. Camera Lens Types.**~~ **shipped (this PR)**: `src/lib/lens.ts` adds `CAMERA_LENS_SPECS` (`macro_1_1`, `petzval_swirl`, `anamorphic_2x`, `tilt_shift`), `effectiveMagnification`, `macroTotalDofMm`, `catseyePupilBounds`, `petzvalCocRadiusPx`, `scheimpflugFocusZMm`, `scheimpflugCocRadiusPx`, and updates `lensToCameraUniforms`; `src/gpu/wgsl/cameraFields.ts`, `src/gpu/camera.ts`, and `src/gpu/wgsl/camera.ts` implement Macro 1:1 depth of field (`total DoF = 2*N*c*(1+m)/m^2`), Petzval field curvature plus tangential cat's-eye pupil clipping (`(abs(u_r)+s)^2 + u_t^2 <= 1`), Anamorphic 2× oval pupil & sensor-space desqueeze, and the Scheimpflug tilted focal plane (`1/d_i + 1/d_o = 1/f`). (Check owed: permanent `npm run` check for Macro 1:1 DoF band within 10%, Anamorphic 2× disc aspect 2.0 ± 0.1 and desqueezed 1:1 framing, Scheimpflug sharp band placement, and Petzval tangential elongation increasing from centre.)
- ~~**31f-4. Lens Type on the desks and the phone.**~~ **shipped (this PR)**: added `lensType`, `lensFNumber`, `lensDistortion`, `lensDispersion`, and `prismAngle` to `VisualizerSettings` / `DEFAULT_SETTINGS` (`0` = `'classic'` / nominal stop / 1× distortion & dispersion / 0° prism turn so absent keys in old presets read as Classic overhead / today's camera bit for bit), `src/lib/lensUi.ts` (deriving `LENS_TYPE_OPTIONS` dynamically from `LENS_SPECS`), `Settings → Look → Lens`, the Perform desk's `Lens` panel (`DeskPanels.tsx`), the phone's Looks sheet (`PhoneLens.tsx`), the phone remote (`RemoteControl.tsx`), `LEARNABLE_SETTINGS` + `'lens-type'` MIDI action, `PINNABLE`, `GLIDES`, `PATCH_TARGETS` (dials), `settingGate.ts`, `sanitizePatch`, and `src/engine/frame/draw.ts` (`cameraLens`, `lensType`, `fNumber`, `distortion`, `chromatic`).
- ~~**31f-4b. Every Lens Type on the picker, each glass on its own pass.**~~ **shipped (the re-carry of #1447, #1452 and #1453)**: `src/lib/lensUi.ts` lists all ten types in a stored order that only grows at the end (Classic, Standard 50 mm, then 31f-2's four projector types, then 31f-3's four camera types), each with where its glass sits (`actsOn`); `projectorLensIdAt` / `cameraLensIdAt` hand each pass its own glass or Classic, so a camera lens never runs through the projector pass (the first build let it stand in for an absent projector lens: 36 levels off on the projected show) and `plateUniforms.ts` no longer falls back from one to the other; `projectorDialsInto` turns the dials (Prism Turn degrees to radians) in place each frame. `npm run wgsl` now compiles the projector lens shader (no harness drawing the default plate ever did). *Measured:* `npm run lenstypes` 12/12 in the lab: the prism's copies at 125.58 px against minimum deviation's 125.60 at 1024 (F2, 10°), blue past red 3.50 px against the Abbe number's 3.49, turned +20° to 0.01°, the light split 0.990; the fast lens's corner 0.362 against cos⁴θ × cat's-eye 0.361; the fisheye's and the singlet's off-axis square within 0.1 px of the law's own picture in x and y; Classic, and a camera lens on the show, the plate to the byte.

## 31s. The surface is drawn from the dye, not traced from the liquid (2026-11-22)

- **31s-2h. Shipped (19ak-61, the owner's card): `npm run nolight` line 13 reads the pour 1.38 of the oil's predicted strength on the
  Mac** (S, found building 31s-2f; bar 1.33). Red on the owner's Mac on main (1.38) and with
  31s-2f (1.39); the cloud read 1.30 only because SwiftShader's sixteenth-texel grid snapped the
  oil's barely moved corners back to rest, where every texel centre sits on its cell's diagonal and
  one rule picked the same triangle each time. With 31s-2f the cloud reads as the Mac (1.37): the
  oil's summed |ln T| at Focus 0.56 is 291 there, 289 on the Mac, against 304 snapped. At rest the
  texel centre is on the diagonal of its two triangles, so the drawn light point-samples whichever
  one a hair's displacement picks; look first at whether a texel should take its two triangles'
  light by area (what the wall truly receives) rather than one centre's, and at whether the
  prediction (each lens as strong as its index step) holds for a pancake of oil against a dome.
  Not the path's precision: with 31s-2g's f32 path the cloud reads 1.37 as before (515 against
  291), so the half's rounding was never in it. 19ak-61 (2026-12-15): not the point sample either
  (each texel lit by its triangles' overlap area: pour 538, oil 302, 1.38); the second lead was it.
  The prediction took the oil as 0.8 of its index step, and since 31s-1 the oil's path is its real
  height, 0.0823 rest gaps in its middle against 0.110: read from each lens's own path, 1.72, the
  pour reads 1.03 of it. Shipped in 19ak-61's PR, the owner's choice on a card (12-15).

## 31p. Polarised light: the owner's photograph of dishes between polarisers (2026-11-14)

- **31p-3b. Cellophane: a third retarder of fixed retardation.** — **Shipped** 2026-12-18, #1721 (`docs/plan/log/2026-12/18-31p-3b-cellophane.md`). The classic light-show
  retarder, a sheet of cellophane laid on the plate (about 400 nm a layer, slow axis along
  its roll), stacked to climb the orders, turned to swing the colours. A third rotation in
  `polarSeries` (lib/polarDish.ts's series law takes any number: the Stokes vector through
  each retarder in turn), its layers and angle as settings. *Measure:* two layers at the same
  axis add to one of twice the retardation; crossed, they cancel to dark.
  - 2026-12-18, #1721: `docs/plan/needs/31p-3b-polar-check.md` tracks adding the 31p-3b assertions to `scripts/polar.mjs`.
  - 2026-12-18, #1727: its check's pure-number half is done (`npm run polar` F3, above); the lab lines (cellophaneLayers 1 and 2, polarSeries3, the 0-byte lines) stay owed   in docs/plan/needs/31p-3b-polar-check.md.

## 31f. Lens Type: real projector and camera lenses (asked 2026-10-31)

- **31f-5. Your own Lens Types (Pro).** — **Shipped** 2026-12-19, #1748 (`docs/plan/log/2026-12/19-own-lens-types-31f5.md`). *The owner, 2026-10-31: "just like liquids, let
  pro users create new lens types based on customizing key variables".* As a liquid is
  made from its properties (`lib/liquidFile.ts`, `*.liquids.json`), a Lens Type is made
  from 31f-1's numbers: a `*.lenses.json` file (`"format": "chromaglass.lenses"`), a name,
  and any of focal length, f-number, the angle mapping, distortion k1/k2, falloff, blade
  count and anamorphic squeeze, Petzval radius, the glass's index and Abbe number, and for
  a prism its facets, apex angle and index; a field left out is the Classic overhead's
  value, and a number out of range is held to its range (which may run past real lenses,
  as the dials do), not refused. A Lens Designer on the Design desk starts from any
  built-in type and shows each change on the plate as it is made; the phone's remote edits
  the same numbers through the same lib functions. Making, editing and importing a lens
  is Pro, asked through `tierGates` like custom liquids (the owner's same-day rule,
  built in its own thread); own lenses travel in presets, set lists, the show kit and
  Pro's cloud sync beside own liquids. *Measure:* a node check that a file round-trips,
  out-of-range numbers clamp, a missing field reads as Classic overhead, and a Free or
  Home licence cannot save or import one; `npm run panel`, `npm run desk`,
  `npm run phone`, and the `setting-auditor` agent.

**Not copied.** Sprites and overlays (Lens Flare, Atmospheric Glow, Orbs, Smoke & Fog,
Light Leaks): pictures laid over the plate, where a show's glow is the lamp through the
liquid (18b, 18e). Glitch, Scanline, Mosaic, Kaleidoscope, Ripple and Displacement
warps and the dissolve library: what every VJ tool ships ("Not doing"), and Beat Reactor
mostly drives them as whole-frame motion, off by default here. The gobo library, Light
Flicker and Flashing (the flash guard, 14i, keeps flashes off the wall). The
machine-learning tools (DeNoise, UpRes, Retimer, Face, Matte Assist, Depth Map): they
repair or mask footage the plate does not have, and anything that reads as generated fails
the rule that nothing looks like AI. Keying, retouching, titles and the VR tools: footage
work. The audio visualizer's spectrum bars.
  - 2026-12-19, #1748: the measure named the `setting-auditor` agent; its pass is in the PR. The owner's   eyes on the designer wait in `docs/plan/needs/31f-5-lens-designer-eyes.md`.
- **31f-5b** — **Shipped** 2026-12-20, #1839 (`docs/plan/log/2026-12/20-register-pourstreaks-lensfile.md`). (XS, open): `npm run lensfile` is not in `scripts/checks.json` yet; that file is held
  by an open PR (smear). Register it (node harness, cloud shard) once that merges
  (`docs/plan/needs/31f-5b-lensfile-manifest-check.md`).
  - 2026-12-20, #1839: closed by this entry's registration of `lensfile`.

## 31p. Polarised light: the owner's photograph of dishes between polarisers (2026-11-14)

- **31p-3b-size** — **Shipped** 2026-12-22, #1941 (`docs/plan/log/2026-12/22-31p-3b-size.md`). (S, open): `scripts/polar.mjs` is 58 KB, over the 40 KB warning. Its lab block is one `page.evaluate`; the
  next part added should go in a file of its own (`scripts/polar*.mjs`), not here.

## 31s. The surface is drawn from the dye, not traced from the liquid (2026-11-22)

- **31s-11. Open, found 2026-11-23 filming PR #946: the gate calls a fixed dev server old.** — **Shipped** 2026-12-22, #1937 (`docs/plan/log/2026-12/22-31s-11-flowergate-vite-modules.md`).
  `pageHasFix` (`scripts/flowergate.mjs:75`) finds the plate's module through
  `performance.getEntriesByType('resource')`, and the browser keeps only 250 resource entries by
  default. Under vite's dev server the page loads every module as its own file, so the list stops
  at about 244 scripts before `plateSlope.ts`, and the gate refuses a build that does carry the
  fix (curl of both servers showed `fn cellDensity`). The built site bundles its modules, so it is
  not affected. Fix: raise the buffer before the page loads (`performance.setResourceTimingBufferSize`
  in an init script) or fetch the module by its path and look for the marker there. *Measure:* the
  gate passes a vite server of main and still refuses one checked out before #933.
  - 2026-12-22, #1937: No `checks.json` entry covers `pageHasFix` directly; the existing filming checks reached by `scripts/flowergate.mjs` (`untilrunning`, `halfhour -- --controls`, `tvloops -- --judge`) stay unchanged.
- **31s-3b** — **Shipped** 2026-12-23, #2002 (`docs/plan/log/2026-12/23-31s-3b-bluralpha-wide.md`). (S, open): `blurAlpha` wide 5×5 branch (`src/gpu/wgsl/plate/shared.ts`): when `blurFluid * U.gridSize >= 0.5`, tap spacing is `blurFluid * U.gridSize` texels, which exceeds 1 texel at high Gooey/PostBlur or small resolutions (e.g. `2.67` texels at 1920px max, `1.26` texels at 640px defaults); the 3×3 branch (`< 0.5`) is already dense (`< 0.78` texels). Needs a cell/texel-dense replacement without regressing `npm run filmrings`.
  - 2026-12-23, #2002: `npm run filmrings` waited 15 min on the Mac GPU queue behind deploy run `51267618257` (`plate` shard ended, `show` shard at 8 min) and was stopped per the queue rule. GPU harnesses owed once the Mac queue clears: `npm run filmrings`, `npm run wgsl`, `npm run leandisplay`, `npm run samelook`.
  - 2026-12-23, #2002: Check owed (Claude writes checks): assert `blurAlpha` wide-branch isotropy and knot smoothness across `bTex = 1.08, 1.26, 2.67` (plus `filmrings`' `wide` shot, currently printed only).

- **31s-3e** — **Shipped** 2026-12-23, #2027 (`docs/plan/log/2026-12/23-31s-3e-blur-subtexel.md`). (S, shipped here): `blurAlpha`'s wide branch moved an edge by up to 0.058 texel under sigma 0.7, depending on where the edge fell between texels (found landing 52-4b over 31s-3b).
