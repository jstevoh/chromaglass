# 31. Optics and the wall: what Boris FX Continuum showed (2026-10-11)

*Asked 2026-10-11: the owner shared Boris FX Continuum and asked for more ideas. The
owner put all five below into the plan the same day.*

**What Continuum is.** An offline plug-in suite for After Effects, Premiere, Resolve,
Avid, Nuke and Vegas (2026.5, May 2026): a few hundred effects sold in units (light and
glow, film style, warps, keying, transitions, particles, titles), Mocha tracking, a run
of machine-learning repair and masking tools, and Beat Reactor, which drives any effect
from an audio file through rectangles drawn on a spectrum.

**Where ChromaGlass already stands.** Beat Reactor is the patch bay with 30a's shaping;
Pixel Chooser is §25's areas, the mixer's layers and the wall's shapes; its dissolves are
the look fade, the mixer and 18g's flushing; Particle Fluid Dynamics is the solver; Motion
Blur ML's trail is 5-shutter; Curl's heat haze is 18f through 18e's index; its colour
management is 18k-linear; Super LED is Art-Net (14q). The rest is post-production on
footage, or a picture laid over the plate.

**Ranked.** By what a performer gains for the work; each is briefed by Claude with its
check written first and built by Antigravity. None moves the whole frame by default, and
every sound reading is a fast one (the owner's rules).

1. **31a**, the projector's focus across the two dishes.
2. **31b**, a warp grid for curved walls.
3. **31c**, two more ways to shape a sound cord (with 30a).
4. **31d**, colour at a defocused edge (inside 18e).
5. **31e**, halation in the Photograph style.
6. **31f**, Lens Type: real projector and camera lenses (2026-10-31, after 31a).

## 31a. Both dishes are always in focus

*2026-11-27: §51 builds this as **51b**, one focus per projector with the lamp's image as the
pupil, and uses it for a focus dissolve (51c). Build it from there.*

The plate's two layers are drawn sharp, as if they sat in one plane. The camera looks
have a focus, but over the dye's painted height (`camera.ts`, the circle of confusion from
`h − U.focus`), which 18e says is not a real height. On an overhead the two dishes sit at
different heights between the condenser and the lens, so the lens focuses on one and the
other goes soft: the blur is a disc, the lens pupil's image, sized by the thin-lens law
from the distance between the dishes and the aperture. Riding the focus from the colour
dish to the oil dish is a move an operator makes by hand. Add one focus control in the
projector's terms (which plane, and the lens's aperture): each layer gets a disc blur sized
by its distance from that plane, and the same distance is 18e's shadowgraph Δz, so the
edge doublets flip as focus passes through a layer, as Becke lines do. The default keeps
both layers sharp (today's look). MIDI-learnable, on both desks and on the phone's remote.
*Measure:* in the lab, a sharp disc on each layer: the edge's 10–90 % width against the
focus setting within 10 % of the thin-lens prediction, and the default the same picture
to the bit. After 18e.

## 31b. A surface on the wall is four corners only

Every surface is four corners and one projective map (`outputConfig.ts`): right for a
flat wall, wrong for a dome, a column, a curved cyc or a hanging sheet, which gigs often
have. Let each surface carry a grid of control points (up to 8 × 8, smoothly
interpolated) inside its corner pin, and load an ST map (a 16-bit image of UV coordinates
exported from projection-mapping or calibration tools). The test pattern goes through the
same grid. On the phone, the remote's wall page drags grid points as it drags corners now.
*Measure:* `npm run map` extended: a known warp applied to the test pattern puts each
grid crossing within half a wall pixel of where it should land, and an untouched grid is
the same picture to the bit.

## 31c. A sound cord reads only how loud its band is

Beat Reactor's samplers have a mode that outputs *which* frequency in the rectangle is
loudest, and a delay. Add both to 30a's cord: a third mode, *where in the band*, whose
output is the position of the loudest part inside the dragged band (0 to 1), so a walking
bassline moves a setting (a hue within the palette, say) by its note and not its
loudness; and a delay per cord, in beats or milliseconds, so one kick can land on two
settings one after the other. Absent fields read as today. On the phone, the patch view
carries both. *Measure:* added to 30a's check: a tone swept across a dragged band gives a
rising output within one bin, and a delayed cord fires within a frame of its delay.

## 31d. A defocused edge has no colour

A liquid's index varies with wavelength, so 18e's shadowgraph evaluated per band gives
the bright and dark doublets at a defocused oil edge faint colour. Small: inferred at a
few per cent of the deflection for water against mineral oil, so a refinement and not a
new look. Inside 18e, use the six-band spectral path that exists and give each liquid a
dispersion (Cauchy coefficients) next to its index in 18d. Chromatic aberration stays a
named dial in the camera looks only. *Measure:* in the lab, the red and blue fringe
offsets at a defocused oil edge in the ratio the Cauchy fit predicts, and zero at focus.

## 31e. The Photograph style glows white

The photographs the style is built from are on film, where light through the emulsion
reflects off the base and comes back through the red-sensitive layer first: a red-orange
halo round bright highlights, its width set by the base's thickness (halation). The
camera pass's bloom is white, the digital version. In the Photograph style, make the
bloom a halation kernel weighted to red at a fixed width in film terms; off in the
light-show style, as bloom is. *Measure:* a `look` render: the halo round a point
highlight is redder than its source, and its radius holds when the plate's resolution
changes.

## 31f. Lens Type: real projector and camera lenses (asked 2026-10-31)

*The owner asked whether lens styles belong in the physics, chose "projector and camera
styles" on 2026-10-31, and named the picker **Lens Type**.*

**Where it stands.** Projector Focus bends light for real at an oil edge (18e's
shadowgraph from n·h), but both dishes sit in one plane (31a). The camera pass's lens is
partly painted (`src/gpu/wgsl/camera.ts`): its circle of confusion is
`abs(h − focus) · aperture · 9` over the dye's painted height, its fringing a dial
(`chromatic`) rather than a glass, and its vignette and grain fixed at 0.6 in
`fillCameraUniforms`. No setting says what lens is in front of the plate.

**The rule for every Lens Type.** A type is a set of numbers a real lens has, never a
filter: focal length, f-number, the mapping from angle to image height (rectilinear
`r = f·tanθ`, equidistant fisheye `r = f·θ`), distortion (Brown–Conrady k1, k2),
relative illumination (cos⁴θ times the pupil's mechanical vignetting), the pupil's shape
(blade count, an anamorphic squeeze), field curvature (Petzval radius) and the glass's
dispersion (Abbe number V, which sets lateral colour). Each type's numbers come from a
datasheet or a lens-design reference cited in the PR, not tuned by eye. The dials under
the picker scale those quantities from very gentle to past nature (the owner's rules,
2026-10-30 and 10-31). Every type is MIDI-learnable, on both desks, in presets, and on the
phone's remote, in the same PR. Lens flares and light leaks stay out (Not copied, below).

- ~~**31f-1. One lens model (after 31a).**~~ **shipped (this PR)**: `src/lib/lens.ts` turns a Lens Type and its dials into uniforms read by both `src/gpu/plateUniforms.ts` (`lensToPlateUniforms`, carrying 31a/51b's `focusBoxPx`, `lensStop`, and `cameraOn`) and `src/gpu/camera.ts` (`lensToCameraUniforms`). In the camera pass (`src/gpu/wgsl/camera.ts`, `cameraFields.ts`), non-classic lenses compute thin-lens CoC from real liquid height in millimetres (`SurfaceHeight`, drops' domes in the 2 mm gap, ferrofluid spikes up to 4 mm encoded in `aux.z` when `cameraOn > 1`), map `chromatic` to glass Abbe number `V`, apply Brown–Conrady distortion / rectilinear or equidistant mapping, and replace the fixed `0.6` vignette with linear-light `cos^4(theta)` times cat's-eye pupil overlap; the default `'classic'` type preserves today's pixels bit for bit. (Check owed: permanent `npm run` check for thin-lens blur width, Brown–Conrady distortion, `cos^4(theta)` × pupil falloff, and `'classic'` bit identity; verified in `scratch/lens-check.mjs` 7/7.)
- ~~**31f-2. Projector Lens Types.**~~ **shipped (this PR)**: `src/lib/lens.ts` (`PROJECTOR_LENS_SPECS`, `lensToPlateUniforms`, `lensToProjectorUniforms`) and `src/gpu/projectorLens.ts` (`PlateProjectorLens`, `src/gpu/wgsl/projectorLens.ts`, `projectorLensFields.ts`, wired through `src/gpu/plate.ts` and `plateUniforms.ts` into `WebGPUOutput`) implement the five projector lens optics on the projected show (`renderStyle !== 'photo' && !cameraOn`): **Classic overhead** (`legacy: true`, `320 mm` head triplet over `285 mm` stage, `32×16 mm` condenser pupil, bit-for-bit identical default); **Fast** (`300 mm f/2.0`, `150×150 mm` pupil widening 31a/51b `focusBoxPx` and `backBoxPx`, plus `cos^4 θ · P(θ)` falloff); **Dome fisheye** (`120 mm f/2.8` equidistant `r = f·θ` projection, Miyamoto `cos^1 θ · P(θ)` falloff, routed through `WebGPUOutput` for `31b`'s warp grid); **Vintage singlet** (Schott N-BK7 crown `n_d = 1.51680`, `V_d = 64.17`, `f = 280 mm f/4.0`, Petzval `|R_P| = n_d·f = 424.704 mm` corner softening via `DISC48`, lateral CA from `1/V_d`, `cos^4 θ · P(θ)` falloff); and **Prism attachment** (5-facet Schott F2 wedge prism `n_d = 1.62000`, `V_d = 36.37`, `A = 10°`, symmetric minimum deviation `δ(λ) = 2·asin(n(λ)·sin(A/2)) − A` within `0.57 %` of `(n − 1)·A`, red-to-blue dispersion matching `V_d`, 7-tap optical blur, rotatable via `prismAngleRad`, light-conserving across facets). Picker/dial/cord UI (`Lens Type`, `f-number`, `distortion`, `dispersion`, `prism` turn) remains in `31f-4`; dome grid remains in `31b`. (Check owed: permanent `npm run` check for all 5 projector lens types, datasheet prints, prism δ within 2 %, and V_d dispersion ratio; verified 9/9 on WebGPU via `scratch/projector-lens-check.mjs`.)
- ~~**31f-3. Camera Lens Types.**~~ **shipped (this PR)**: `src/lib/lens.ts` adds `CAMERA_LENS_SPECS` (`macro_1_1`, `petzval_swirl`, `anamorphic_2x`, `tilt_shift`), `effectiveMagnification`, `macroTotalDofMm`, `catseyePupilBounds`, `petzvalCocRadiusPx`, `scheimpflugFocusZMm`, `scheimpflugCocRadiusPx`, and updates `lensToCameraUniforms`; `src/gpu/wgsl/cameraFields.ts`, `src/gpu/camera.ts`, and `src/gpu/wgsl/camera.ts` implement Macro 1:1 depth of field (`total DoF = 2*N*c*(1+m)/m^2`), Petzval field curvature plus tangential cat's-eye pupil clipping (`(abs(u_r)+s)^2 + u_t^2 <= 1`), Anamorphic 2× oval pupil & sensor-space desqueeze, and the Scheimpflug tilted focal plane (`1/d_i + 1/d_o = 1/f`). (Check owed: permanent `npm run` check for Macro 1:1 DoF band within 10%, Anamorphic 2× disc aspect 2.0 ± 0.1 and desqueezed 1:1 framing, Scheimpflug sharp band placement, and Petzval tangential elongation increasing from centre.)
- ~~**31f-4. Lens Type on the desks and the phone.**~~ **shipped (this PR)**: added `lensType`, `lensFNumber`, `lensDistortion`, `lensDispersion`, and `prismAngle` to `VisualizerSettings` / `DEFAULT_SETTINGS` (`0` = `'classic'` / nominal stop / 1× distortion & dispersion / 0° prism turn so absent keys in old presets read as Classic overhead / today's camera bit for bit), `src/lib/lensUi.ts` (deriving `LENS_TYPE_OPTIONS` dynamically from `LENS_SPECS`), `Settings → Look → Lens`, the Perform desk's `Lens` panel (`DeskPanels.tsx`), the phone's Looks sheet (`PhoneLens.tsx`), the phone remote (`RemoteControl.tsx`), `LEARNABLE_SETTINGS` + `'lens-type'` MIDI action, `PINNABLE`, `GLIDES`, `PATCH_TARGETS` (dials), `settingGate.ts`, `sanitizePatch`, and `src/engine/frame/draw.ts` (`cameraLens`, `lensType`, `fNumber`, `distortion`, `chromatic`).
- ~~**31f-4b. Every Lens Type on the picker, each glass on its own pass.**~~ **shipped (the re-carry of #1447, #1452 and #1453)**: `src/lib/lensUi.ts` lists all ten types in a stored order that only grows at the end (Classic, Standard 50 mm, then 31f-2's four projector types, then 31f-3's four camera types), each with where its glass sits (`actsOn`); `projectorLensIdAt` / `cameraLensIdAt` hand each pass its own glass or Classic, so a camera lens never runs through the projector pass (the first build let it stand in for an absent projector lens: 36 levels off on the projected show) and `plateUniforms.ts` no longer falls back from one to the other; `projectorDialsInto` turns the dials (Prism Turn degrees to radians) in place each frame. `npm run wgsl` now compiles the projector lens shader (no harness drawing the default plate ever did). *Measured:* `npm run lenstypes` 12/12 in the lab: the prism's copies at 125.58 px against minimum deviation's 125.60 at 1024 (F2, 10°), blue past red 3.50 px against the Abbe number's 3.49, turned +20° to 0.01°, the light split 0.990; the fast lens's corner 0.362 against cos⁴θ × cat's-eye 0.361; the fisheye's and the singlet's off-axis square within 0.1 px of the law's own picture in x and y; Classic, and a camera lens on the show, the plate to the byte.
- **31f-3b. The camera Lens Types measured in the lab** (S–M; owed by 31f-3, found landing it 2026-12-11). 31f-3's numbers came from a throwaway harness (macro sharp band 1.0% / 3.7% off the DoF law, anamorphic disc 1.99:1, tilt-shift band within 1 px of Scheimpflug, Petzval discs 1.1–1.36 tangential). `npm run lenstypes` asks their laws from outside the file but does not draw them: it needs the camera pass and a relief (domes of known height) in the lab. Also owed there: the vintage singlet's lateral colour and Petzval corner blur against its glass, and the projector pass sitting out under the camera (the `projectedShow` gate in `fillPlateUniforms`, never drawn).
  - *Audit on `origin/main` (`0578b7ea` / `dbf00a1c`, Metal GPU, 2026-12-12; no source or check code changed):*
    - *Baseline on `dbf00a1c`:* `npm run lenstypes` `14/14` (projector lenses + `38q-1` physical bloom; camera types, singlet lateral colour/Petzval corner blur, and `projectedShow` gate in the lab remain unmeasured there). A Metal GPU throwaway probe on `0578b7ea` measured all three owed parts through `lab.render`:
      1. *Vintage singlet (`512²`):* corner square at `(0.84, 0.84)` gave `rR=239.713`, `rG=240.878`, `rB=242.059` (`rB − rR = 2.346 px`, `(rB − rR)/rG = 0.00974` vs `caScale = 0.65 / 64.17 = 0.01013`), and Petzval 10–90% edge width grew from `1.507 px` at the centre to `6.290 px` at the corner.
      2. *`projectedShow` gate (`512²`):* with `camera: 1` and `cameraLens: 'standard'`, `projectorLens: 'prism'` vs `'classic'` and `'fast'` vs `'classic'` both differed by `0` levels (`maxDiff=0`), while `camera: 0` (`renderStyle: 'show'`) with `prism` vs `classic` differed by `133` levels.
      3. *Camera Lens Types (`chain: { sensor: false }`, `renderStyle: 'photo'`, `camera: 1`):* on a `BeadField` dome relief (`drops = 1`, `r = 0.25 * N`, `beads: 0.5`, `0..2 mm` height), `macro_1_1` (`aperture: 0.5`) gave sharp foot at `focus = 0 mm` (`0.892 / 0.821 px` at `y = 20 / 60`) vs blurred dome (`4.253 / 4.197 / 4.033 px` at `y = 128 / 192 / 256`), flipping at `focus = 2 mm` (`3.775 / 3.860 px` at foot vs `0.858 / 0.824 / 0.855 px` on dome), and on a flat plate `0.857 → 2.219 → 3.022 px` across `focus = 0 / 0.78 / 1.5 mm`; `tilt_shift` (`z = 0`, `aperture: 0.5`) put the sharp band at `y = 257` (`0.812 px`, edge `y = 400` at `3.853 px`) for `focus = 0 mm` and moved it to `y = 286` (`0.806 px`, `y = 256` at `0.863 px`) for `focus = 2 mm`; `petzval_swirl` (`aperture: 1.0`, `focus: 0 mm`) gave dot `st/sr` rising from `0.999` (centre) to `1.077` (midX), `1.266 / 1.265` (edgeX/edgeY), and `1.373` (diagonal `(0.82, 0.82)`); `anamorphic_2x` (`1024²`, `aperture: 1.0`, `focus: 4 mm`) gave `aspect(sy/sx) = 1.631` on a 1 px dot (`coc ≈ 2.96 px` inferred at `zoom = 1, f/1.15`; `512²`, `aperture: 0.5`, `focus: 0 mm` gave `0.997` on an in-focus circle).
    - *Blockers:* (1) `31f-3b` is purely check/harness work (`scripts/lenstypes.mjs` and `scripts/lab-entry.ts`), which is reserved for Claude Code (`AGENTS.md`, `docs/handoff.md`: Antigravity never writes or edits checks); (2) `scripts/lab-entry.ts:1176` (`fillCameraUniforms`) currently passes only `lensType: cam.cameraLens` and `view.settings` (`camera`, `refraction`, `chromaticAberration`, `focus`, `aperture`, `bloom`), without `fNumber` (`lensFNumber`), `zoom`, `distortion` (`lensDistortion`), `vignette`, `tiltDeg`, `tiltAxisDeg`, or `lensChromaticArg` (`lensDispersion`), capping `anamorphic_2x` `CoC` at `zoom = 1` in `lab.render` until the harness forwards camera dials.
- **31f-5. Your own Lens Types (Pro).** *The owner, 2026-10-31: "just like liquids, let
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

## 31p. Polarised light: the owner's photograph of dishes between polarisers (2026-11-14)

*The owner, 2026-11-14, sent a photograph of moulded petri dishes between polarising sheets
("Check these bubbles out"; `references/still-polarized-dishes` in the project's shared
files): rainbow bands in the Michel-Levy order, pinwheel fans about each dish's injection
point, thin pale rims, a pale field (the sheets not fully crossed). The colours are
birefringence, not a thin film. The owner asked for the polariser, a turnable analyser and a
liquid that lights where its flow stretches it ("Let's do it!").*

- **31p-2. The colour lingers after the stir.** A liquid that shows flow birefringence has a
  relaxation time: its molecules stay lined up for a while after the flow that lined them up
  slows, so a stirred micelle solution keeps glowing and fades. 31p-1 reads the strain rate
  of this instant (a Newtonian liquid's stress). Carry a conformation tensor on the solver
  (Oldroyd-B: advected, stretched by the velocity gradient, relaxing at a time the dial
  sets), and take the retardation and axis from its anisotropy. A solver field, so it lives
  in `src/gpu/fluid` and the plate reads it. *Measure:* a stir stopped dead keeps its colour
  for about the relaxation time and then goes dark, in the lab; a check in `npm run polar`.
- **31p-3a. The dish warms and its stress relaxes.** 31p-3's dish is the frozen stress of
  moulding, fixed in the plastic. A real dish under a hot projector lamp also carries
  thermal stress (the middle warmer than the rim, so the base pulls in hoop tension that
  shifts the rings as it warms) and, near its glass transition, creeps. Carry the dish's
  temperature from the lamp (the plate's lamp power and on-time), add the thermal hoop stress
  (E alpha dT over 2, the plane-stress disc) to the moulded one, and let the rings drift as
  it warms. *Measure:* with the lamp on, the rings move outward over minutes in the lab and
  stop when the temperature does.
- **31p-3b. Cellophane: a third retarder of fixed retardation.** The classic light-show
  retarder, a sheet of cellophane laid on the plate (about 400 nm a layer, slow axis along
  its roll), stacked to climb the orders, turned to swing the colours. A third rotation in
  `polarSeries` (lib/polarDish.ts's series law takes any number: the Stokes vector through
  each retarder in turn), its layers and angle as settings. *Measure:* two layers at the same
  axis add to one of twice the retardation; crossed, they cancel to dark.
- **31p-4. The second plate's liquid.** 31p-1 reads the lead plate's flow (`vel0`); a
  two-plate look's back plate retards too. Two retarders in series at different axes are
  not one retarder; for small retardations the doubled-angle vectors add, and exactly they
  multiply as Jones matrices. *Measure:* the same stir on Layer 1 alone lights as on Layer 0.
- **31p-5. The dye's own spectrum through the sheets.** The plate multiplies the picture by
  the sheets' RGB colour, the product of the integrals, where the light on the wall is the
  integral of the product (a narrow-band dye through a narrow band of the chart). Exact
  would carry the dye's absorption spectrum into the table. *Measure:* against
  `polarSpectral` with a dye's spectrum, the drawn colour within a few levels.
- **31p-6. The scale in real units.** The Birefringence dial is nanometres per unit of the
  solver's strain rate, measured in the lab, because the plate has no physical clock for
  its velocity. When the solver has one (mm/s at a known Speed), the dial can become the
  stress-optic coefficient times the viscosity, with the liquid's depth from the gap.
- **31p-7. Glitter and the side lamp through the sheets.** The lens pass (`gpu/glint.ts`)
  draws after the display, so its glints are not between the sheets. Polystyrene flakes
  depolarise; the side lamp is not polarised by the stage's polariser and passes the
  analyser at a half. *Measure:* with the sheets in and crossed, a still plate's glints are
  dimmed by the analyser and not by the polariser.

## 31s. The surface is drawn from the dye, not traced from the liquid (2026-11-22)

*The owner, 2026-11-22, on the flower (eight grey discs round every moving drop, 15g-15):
"why are we using stencils at all? ... and not simulating the actual physical effect of
things?" The flower was a sampling fault: the plate's slope was read from taps three cells
apart, so a drop narrower than that was seen once per tap and drawn eight times. The stopgap
(15g-15) reads the slope with a dense smooth stencil instead, but the deeper fault stays:
the light the plate draws is not the light a liquid would throw. The optical path comes from
how much dye sits in a cell, not from the shape of the oil and water surface, and the light is
only darkened where it is, never moved, so there are no caustics: no bright rims focused by a
lens-shaped drop, no shadow beside it.*

- **31s-2b. The pupil's loss from the same traced path** (M; changes every oil look in focus, so
  films for the owner). In focus `oplPupilLoss` still reads the derive pass's `.z`, |grad OPL|
  from the view's oil share, a phase-field edge a cell or two wide, where the trace reads the
  height's meniscus. Move `.z` onto the same path (`surfacePath` per tap) and let the trace drop
  rays bent past the lens's acceptance (the aperture loss as optics, not a stencil), then retire
  `oplPupilLoss`. Measure: an oil drop's in-focus rim width against 2 l_c; light kept apart from
  what the pupil takes.
- **31s-2c. Each projector traces its own Focus** (S). The trace runs once a frame at the main
  uniforms' Focus; a projector source drawn again with its own (`drawSource`) reads the header,
  sees another dz, and falls back to the first-order shadowgraph. Trace per source when two
  projectors' Focus differ. Measure: two sources at Focus 0.5 and 0.8, the second traced.
- **31s-2d. The trace's cost on the Air** (S). Off focus it adds, per layer, a ray pass over
  (m + 9)^2 vertices, 2 (m + 8)^2 triangles drawn and splatted (m = half the packed dye, at most
  512, so about 0.54 M triangles at grid 768) and two blur passes. Measure the frame on the Air at
  1600^2 at Focus 0.8 against 0.5 (`npm run encode` counts the passes); if it is past a
  millisecond, trace at m/2 when the lamp's disc is wider than two texels. Measured on the
  owner's Mac in the first films (Oil & Water, 1440x900, 10.8 s takes): Focus 0.8 recorded 485
  frames against main's 566 (about 45 fps against 52); at 0.5 and 0.6 both 646 to 647 (60 fps).
  So it is the far throw that costs, where more triangles gather into splats and folds overlap.
- **31s-2e. The pupil's conversion still takes a rest gap as 6 mm** (S, found building 31s-2).
  `oplPupilLoss` turns rest gaps per texel into plate widths by `DISH_REST_GAP * logicalGrid`,
  which is a rest gap of 0.03 plate widths (6 mm); since 38r the gap is 2 mm
  (`DISH_GAP_METRES`), as the trace uses. Fold into 31s-2b, or fix alone with the in-focus films.
- **31s-2h. `npm run nolight` line 13 reads the pour 1.38 of the oil's predicted strength on the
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
  291), so the half's rounding was never in it.
- **31s-3. The other sparse stencils.** Still reading the plate at a stride: the camera's
  camLap (an 8-tap max, plateTransmit.ts), lacing() (a 4-tap cross at 3 cells, 33c), the
  lamp's lampBendAt and defocusShadow's reads of the derived layer, and blurAlpha (3x3). (The
  bubble glow's airNear, a 9-tap max at 4.5 cells, went with 31s-8.) Each that reads the dye
  itself at one texel a tap, where the dye has four texels a cell, can comb a thin rim the way
  31s-8 found, and should take the cell's mean the way `cellDensity` does. Each can draw
  ghost copies of anything narrower than its stride the way the slope did. Replace each with the
  traced light of 31s-2 where it is optics, or a dense stencil where it is a field read. `npm run flower`
  measures only the slope and its ∇², so none of these is covered by it yet (31s-10).
- **31s-4. Retune the looks on the traced light.** Now 31s-2 draws the plate off focus (and
  31s-2b will in focus), every preset's brightness, contrast and rim weight moves where Focus is
  set off its middle. Retune on films from the Mac, judged by the owner
  against the reference library (watch skill; the owner's part judging skipped 2026-11-29, 54h-2).
- **31s-6. Open, found on main's deploy of 2026-11-22 (ebfa3324): `npm run holeline` was
  calibrated on the stride-3 stencil 15g-15 replaced.** The dense slope (#933, `plateSlope.ts`,
  sigma 1.5 cells) reads a hole's rim about 1.6 to 2 cells wider than the Sobel did, so
  holeline's precondition throws before any line is judged: "the hole of 5.0 cells has its rim
  at 6.7 cells" against `RIM_SLACK` 1.5 (bisected to ea277f3d; 61cab2c4 passes). Past it, on
  the dense stencil, every feature line holds ("no line round a hole" at most 0 levels) and two
  controls miss: "the control finds the glow" (3.7, wanting more than 6) and "the smallest hole
  is partly flattened" (5.28 against 0.9 times 5.47). A narrower stencil (sigma 1.0) breaks the
  controls further, so it is the check's yardstick that moved, not the picture. Fix: read the
  rim the way the dense stencil spreads it (its reach, `SLOPE_REACH2`, rather than a fixed
  slack), and set the glow control's size row from the dense slope's own response, or from
  31s-2's traced light once it draws the plate. Never a looser bar without the owner's word;
  until then holeline stays red on main's checks (the site deploys without them, 19ak-21).
- **31s-7. Open: two films and the Mac app still draw the flower.** Four films are re-recorded on
  main with the dense slope and replace the privated ones (shipped 2026-11-22: Effervescence,
  The Distant Sun, Undertow, Machina, each with its card loop; a close look at Galaxy's bubbles
  in the new film shows one ring each, no lobes). Hymn to the Dawn and Permafrost were filmed
  before #933, so their channel films and card loops still carry it: re-record both with
  `npm run sitefilms` and swap them the same way. The Mac app's last release (1.3.1652) was
  built before #933 and draws the flower until the next release. A preview server left running
  from an old checkout shows it too; judge only from main or the live site.
- **31s-9. Open: ∇² ripples on a gentle tilt.** Found by `npm run flower`: dye on a linear tilt
  (no rim, no air) should read zero Laplacian, but the derive pass reads a smooth ripple of
  period three cells (about ±0.07 in its units) all across the tilt, far past the slope's
  reach, under both builds alike (the point-read control as a square wave of the same period).
  Suspects: how calcOpl turns dye into optical path, a channel of the dye the path does not
  share, the half-float derived layer, or perTap/oplAt. Measure first: ∇² of a pure tilt with
  no air, by channel and by derived format. The flower check uses a piled rim, not a tilt,
  until this is found.
- **31s-10. Open: the flower check sees one size and one layer.** `npm run flower` measures the
  derived layer at gridSize 768 only; the app also runs 512 (2.7 texels a cell, where a one-cell
  box is not a whole number of texels) and 1024. Nor does it measure the drawn picture, so a
  stencil downstream of the slope (31s-3) could draw the flower with this check green. Measure
  each size with a box of its own cell, and the drawn frame of a ring with the comb.
  The gate itself (31s-8) covers every harness that records the plate for anyone to see:
  `recorder.mjs` (every take, asking the open page for the fixed code), `film`, `showreel`,
  `sitefilms` (and its `--films-from`), `tvloops` (and `--from-raw`) and `tvfilms --from`.
  Left out on purpose: `render-app` and `clipApp` record only for their own checks, and
  `landingfilms` and `render.mjs` record nothing.
- **31s-11. Open, found 2026-11-23 filming PR #946: the gate calls a fixed dev server old.**
  `pageHasFix` (`scripts/flowergate.mjs:75`) finds the plate's module through
  `performance.getEntriesByType('resource')`, and the browser keeps only 250 resource entries by
  default. Under vite's dev server the page loads every module as its own file, so the list stops
  at about 244 scripts before `plateSlope.ts`, and the gate refuses a build that does carry the
  fix (curl of both servers showed `fn cellDensity`). The built site bundles its modules, so it is
  not affected. Fix: raise the buffer before the page loads (`performance.setResourceTimingBufferSize`
  in an init script) or fetch the module by its path and look for the marker there. *Measure:* the
  gate passes a vite server of main and still refuses one checked out before #933.
- **31s-12. Open: the flower gate times out in a busy film queue.** Found 2026-11-23 in 48q:
  `film.mjs` asks `untilFlowerFree` before it takes the film lock, and `npm run flower` then
  queues on that lock itself, so with the queue over ten minutes long the gate's limit ran
  out and refused the film ("the flower check ran past 10 minutes"). A run inside
  `maclock.mjs run` does not hit it, since the check inherits the held lock. Take the lock
  first, or let the gate's limit start when the check gets the GPU. The same run found the
  gate checking the main checkout's source from a worktree whose node_modules links there
  (refused for a missing `flower.mjs`); #944 fixed that by checking the working directory's
  checkout first, the one whose `dist` is filmed.
- **31s-13. Open: linked worktrees share one bundle cache.** Found 2026-11-22 (34a-6f): a
  worktree whose `node_modules` links to another checkout writes every harness's bundle
  (`sitefilms`, `film`, `showreel` …) to that checkout's `node_modules/.cache/<name>.mjs`, so two
  sessions running the same harness from two trees overwrite each other's bundle between build
  and start. Bundle into the tree's own `scratch/` (git-ignored), or name the bundle by the tree.
- **31s-15. Open: at Dye Index Boost 1 the derive pass's .z is below a half float.** Found with 31s-14: a dye-only rim's |grad OPL| at the real index is about 1e-6, a half float's subnormal range, which the owner's Mac flushes to exactly 0 and the cloud lab keeps. Invisible either way (a real dilute dye's rim is), but any check that reads .z at Boost 1 measures the GPU's denormal mode, not the plate. Store .z scaled (as 38u-20 stored .w less 1.333) or read .z only at a lit boost.
- **31s-5. A realism audit that starts from the rig, not from the code.** The four realism
  passes (§18, §38) went through the code's effects one at a time and asked whether each was a law or
  a stand-in. That way of asking can only find faults in effects someone already wrote. It cannot see
  a phenomenon that nobody built, or a field that is read wrongly. That is how the flower got through
  every pass. It came from a sparse stencil, which is a correct operator on anything wider than its
  stride and draws ghost copies of anything narrower. It also got through because no pass followed
  the light out of the dish, so none asked what a small drop's curved surface does to it. This audit
  turns the question round. Walk the real rig in order (lamp, condenser, glass, liquid layers, glass,
  projection lens, wall, eye). For each stage, list what physically happens there from optics and
  fluid texts, never from our code. Then mark each item as built (with the file), faked (with what
  stands in for it) or missing. Six areas, each with its own list:
  1. **Depth.** The layers have thickness: film height, meniscus, a drop's cap, oil over water, and
     what lies at the bottom against what lies at the top. Is any of it a field, or does the dye
     stand in for it? (31s-1 builds the height.)
  2. **Light all the way through.** Refraction at each interface, total internal reflection, focus
     and caustics, Beer-Lambert absorption by depth, scattering in milky dyes, Fresnel loss and
     dispersion. Does energy add up from the lamp to the wall? (31s-2 builds the trace.)
  3. **Lens and wall.** Depth of field across a dish that is not flat, the lamp's size against how
     sharp an edge can be, vignetting, keystone, the wall's texture and bounce, and how bright the
     wall is against how the eye adapts.
  4. **Sampling.** Every shader read of a solver field at a stride over one cell, every max or min
     over sparse taps, every place a field is drawn at another resolution, with what each can ghost
     or alias. (31s-3 holds the known ones.)
  5. **Dish edges.** The meniscus against the rim, wetting and contact angle, the rim's shadow and
     its refraction, and how drops behave next to the wall of the dish.
  6. **Time.** How fast each thing happens in a real dish (diffusion, Marangoni spreading, settling,
     evaporation, heat from the lamp) against the solver's steps, and what the frame rate smears.
  Checks. (a) Lab: seed single small drops (one to three cells) and moving ones, render the wall,
  and assert one peak per drop in the picture's autocorrelation, with no copies at the stencil's
  offsets. It must fail on the old three-cell Sobel. (b) The optical numbers of our films against
  the real-show references kept for `npm run watch` (jls-liquid-loops-1969, bar-the-dip-2016):
  edge width, how sharp and how high the brightest caustic peaks are, and the dark rims round drops.
  Any number outside the references' range becomes an item in its area. The two halves check each other
  (the owner, 2026-11-22): a number of ours outside the references' range is a symptom, and every
  symptom must point at a rig item that explains it. A symptom nothing explains means the rig walk
  missed a phenomenon. An item marked built whose number is still out of range is really faked. The
  watch tool gains a ghost measure (secondary autocorrelation peaks round small forms), which would
  have caught the flower from the films alone. Each missing or faked item
  the audit finds becomes a plan item in the section it belongs to. Antigravity runs it after 31s-1
  lands. 38w-7 (small cells drawn as rounded squares) may be the same square stencil, so re-film it
  after 15g-15.
