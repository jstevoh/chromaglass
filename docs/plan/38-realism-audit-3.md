# 38. Realism audit: what still imitates, after §18 (continued)

The smaller items, the third pass (38u) and what followed it, cut from `38-realism-audit.md` to keep
that file under the size limit. The fourth pass (38v onward) is in `38-realism-audit-2.md`.

## Smaller, each worth doing when its area is open

- **38k. The spikes' onset and the magnets' field, in tesla.** ~~Fields add, the onset
  worked out~~ **shipped** (#630): several magnets add as vectors, and the liquid's onset,
  Cowley and Rosensweig's field for EFH1 under water through the layer's inner field, is
  4.0 mT (`SPIKE_ONSET` since 38k-7, a share of 0.033), held to an independent solution by
  `npm run disc` 13/13. The plate runs on it since 38k-7 (shipped as #1055, the re-carry of #662). Story
  in `docs/plan-shipped.md` §38k.
  - **38k-1. A Magnetite dial** (S–M; Medium, the owner's call). The ferrofluid's loading
    φ sets Ms and χ together (both in proportion to φ; EFH1 is about 8%), so one dial
    from very dilute (no field raises domes: Ms under Mc) to very loaded (past real, 20%
    and over) moves the onset, the pull (Kelvin's χ in `MAGNET_GAIN`) and the density.
    Needs `SPIKE_ONSET` as a uniform (shared.ts's `spikeAmp`, the film's lift, `fluid.ts`'s
    film gate) and `fluid.ts` is 99.6 KB, so a split first (19ai-10).
  - **38k-2. The pitch and the tension are one number** (S; Low-Medium). The domes' pitch
    (`SPIKE_PITCH`, 8 mm) sets l_c, so the onset reads σ = Δρ g l_c² = 3.3 mN/m for EFH1
    under water: low for a hydrocarbon against water (10–30 mN/m without surfactant at the
    interface). A measured σ would set the pitch (2π l_c, about 14 mm at 10 mN/m) and the
    onset (5.3 mT) together; the pitch is the look's today.
  - **38k-4. The ramp past the onset** (S). `SPIKE_FULL` keeps the old proportion (1.94 ×
    the onset) when 38k-7 moves it: the solver's gate as domes arrive, not their height, which the film's
    lift makes. The subcritical jump and its hysteresis are 9t-3's.
  - **38k-5. The looks' own magnets in the dome checks** (S). `spikes` and `fingers` used
    Magnet Garden's own magnet as their control under the onset; at the real onset (38k-7)
    it is 4.6× past it, so the control becomes a magnet at 0.8 of the onset, whose pull is
    about 3% of Garden's. Add Garden's own magnet as a case that must raise domes, its bar
    set from the Mac's first reading.
- ~~**38l. The glass springs back by the second, not by the frame**~~ — **Shipped, this PR**
  (the glass opens against the film's suction, k(h₀ − h)(h/h_s)³ with Press Lift read at
  the film a full press leaves, STEFAN_FILM 0.30 (38l-4); the dt half already held on a thin gap;
  `npm run stefan`; story in `docs/plan-shipped.md` §38l).
  - **38l-1. The liquid's viscosity in the press and the lift** (S; Low-Medium). Stefan's
    rate goes as 1/μ, and neither the press's closing nor the lift reads the liquid under
    the palm: glycerine presses and lifts as water does. hsPrep's per-cell μ is there to
    read. Found building 38l.
  - **38l-5. A light press barely dents** (M; Medium). Since 38l a held press settles at a
    dent linear in how hard it presses (F/K), where before even a light press dug deep.
    The Mac's lighter recipe (one r30 disc at 0.004 every 60 ms, far lighter than the
    Press tool) went to 0.0129 before and 0.0292 after, and a phone's finger presses are
    lighter still. The press is laid as a gap change a frame, not a force: model the
    hand's press as a force over time (the third option the owner was offered), so a
    soft, long press digs as a soft hand on stiff glass does. Found filming 38l-4.
    38v (2026-11-21): the release too. `squish.ts:705-736` lets Bass Press go in one step; the
    cosine release (`:535-582`, `KICK_RELEASE` 1/3 s at `:478`) runs only for the multi-disc
    kick or off a thin gap (`fluidSimulation.ts:2156-2178`). A glass let go rises only as fast
    as the liquid flows back under it, Stefan's dh/dt = 2h³(F − K(h0 − h))/(3πμR⁴). Release
    through the same gap spring the press uses. Check: after release the gap follows the
    spring's curve, and the rate halves when μ doubles. (S–M; Medium; from RS-42.)
  - **38l-6. The lift's step reads the film at its start** (S; Low). `squeezeUpdate` (and
    the sheet's share in `lib/sheet.ts`) takes 1 − (1 − k)^((h/h_s)³) with the depth held
    at the step's start, so the glass lags where it opens fastest, the snap once a peeled
    press passes h_s: `npm run stefan` reads 2.14% of the press between 60 and 120 frames a
    second at 1 s (bar 3%). A midpoint step (the half step's gap, then the whole step's
    share) takes it to 0.1% in a model, but tried here it moved stefan's "the rate is
    k(h/h_s)³" line, which reads the rate at the step's start with the lab's big spring
    (0.02 a step), 16% off: that line has to read the rate at the step's middle, and the
    sheet and its check take the same step. Found building 38l-4.

- **38n-2. The film's colour at its real thickness** (S, GPU; Medium, the owner's eyes; judging skipped 2026-11-29, 54h-2, so the PR that builds it chooses). A
  pocket moving at a millimetre a second in the default oil lays a film of tens of microns,
  far past interference (the table ends at 1.26 µm), so a real pocket between glasses shows
  no thin-film colour. The plate still maps the film's log thickness onto the old 0.35–1
  colour range: the order follows the flow, the scale is a look. Either Iridescence names
  that scale as a dial past nature, or the film goes through the Airy table at its real
  thickness and bubbles go clear.
- **38n-3. The rock tilts the air too** (S; Low). Bubbles climb by the hold's tilt only
  (`plateSin(tilt, 0)`); the solver also takes the rock's swing (`plateSin(hold, swing)`).

- **38o. The soap film's named shortcuts become items** — *numbered 2026-10-30 as 32f–32j; 32f
  (the frame's border) and 32g (black spots) shipped, 32h–32j open.* (M each; Medium: the lace).
  §32's notes (lines 51–59) name five shortcuts with no open ids: in-plane gravity on a flat
  plate, ζ 1.5 compressing minutes into 30 s (`src/lib/soapFilm.ts:74`,
  `src/gpu/soapFilm.ts:34`), uniform evaporation, rupture as a 0.5 s relaxation to 8 nm, and
  no surfactant transport. The two that set the lace are evaporation (real thinning is
  Plateau-border suction and marginal regeneration at the frame) and rupture (a hole
  nucleates where the film is thinnest, then opens at Culick's speed, which *is* right for
  a free film). Number them in §32 when its next thread opens.

- ~~**38p. Light summed where it is light**~~ (shipped 2026-11-27 with **18k-linear** and
  **16c-linear**, `npm run linearlight`; the leftovers are **38p-1** and **38p-2** below).
  (M, re-baseline; Medium on two projectors, beams
  and the lumia). Names the sites for **18k-linear** and **16c-linear**: the canvas is
  `bgra8unorm`, not `-srgb` (`src/gpu/stage.ts:43`), so the six-band sums
  (`plate.ts:150-153`), the two projectors' add (`:3298`), screen-over (`:2141-2143`), the beams
  (`wgsl/output.ts:287`) and the camera's bloom (`wgsl/camera.ts:128-130`) add encoded values.
  Beer–Lambert's powers commute with the encode, so the dye's depth is right either way;
  the bias is only in sums (a guess of 20–40% too bright in the mids).
  38v (2026-11-21): two sites where it shows: `plate.ts:2755` adds the linear studio light to
  the encoded `edgeLit`, and the drop's total-reflection switch (`ferroDrop.ts:363-374`):
  29a-6.
  Shipped 2026-11-27: `wgsl/plateLight.ts` (lightOf, displayOf, mixLight exact at both ends,
  addLight, and the six bands of Spectral Mix summed on light). Lamp Ground's fades
  (onGround, groundOf, chemOnGround, the closeup's liquidPart), the mixer's faders
  (mixLevelled), the LED ring and lumia as beams (screenOver) and the lumia in the lamp, the camera's depth of
  field and bloom (its knee 0.55 of display values, 0.268 of light) take them. A mixer level
  is a dimmer: its share of the light is the level to the 2.2 (`levelShare`), so half a
  fader looks half and a fader at next to nothing lays next to nothing (`npm run mixer`). The two projectors' add had
  shipped with 51a (#1012, `wallAdd`). `npm run linearlight` 6/6 (halfway 0.730 where
  display values read 0.5; two half lights 0.685 where they read white); `npm run lamp`
  line 6 asks for half of each light. Saved looks are at Lamp Ground 0 or 1 and every row
  at level 1, so the fades move none of them; what moved is the PR's table.
  - **38p-1. The projector pass's beams add as light** (S–M; Low: only the stage's beam
    mode). `wgsl/output.ts` lays each surface and beam by the GPU's blend
    (`gpu/output.ts`, one / one-minus-src-alpha) into the encoded canvas, so two beams on one
    wall add display values. The fix is an `-srgb` view of the canvas texture for that pass
    (configure `viewFormats`), the shader decoding what it samples with the piecewise curve,
    so a lone surface round-trips to the bit. Check: two half-white beams overlapping read
    0.685 of display, one beam unchanged.
  - **38p-2. What is still summed in display values on purpose** (S each; Low). Highlights
    drawn at a size in display values: the ferro glint and the domes' rays (the `pc +=`
    lines in `plate.ts`'s phase branch), the photo style's speculars, the thin film's sheen
    (`plateThinFilm.ts`, 0.08), a bead's glow (`glowC`), the bubbles' six-sample rim
    average, the film projector's row (`plateFilm.ts`), and the closeup ferro drop's
    reflection (Fresnel's F scaling display values, and the studio light added to `edgeLit`,
    38v's site): taken to light it moved the drop's brightest 60 pixels off the key's side
    (`npm run ferrodrop`, -0.07, -0.93 radii), so it goes with 29a-6's switch and that
    look's pictures. Each is a highlight whose strength
    was set by eye on display values, so moving it re-tunes every look that has it: do each
    with that look's pictures. The second plate's blends on the black ground (screen,
    lighter, multiply, exclusion) and a mixer row's Blend picker (Screen, Add, Multiply,
    Key) stay display-value operations: they are a named operation, not two lights
    (taken to light, `npm run mixer` could no longer tell Screen from Add on its plate), and on the lamp ground the second plate is
    already a filter (a product).

- **38q. The camera's lens, not a grade** (S–M; Medium on the camera looks). Sharpens
  **31a**, **31e**. ACES on an 8-bit scene (`52-2` #1109 puts `Light > 0` in half-float
  linear light), smoothstep vignette and opacity-driven CoC (`31f-1` #1427 adds linear-light
  `cos⁴θ × pupil` vignetting, real-height CoC and `DISC48` DoF for physical lens types
  `lensMode >= 0.5`). Remaining pieces:
  - **38q-2. Closeup depth of field as a disc kernel per layer on linear light** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-38q-2-closeup-lens-depth.md`). (M, with
    **47d**): `wgsl/plate/layer0.ts` still computes `dof` as a `0.30` screen-radius mask and
    `wgsl/plate/detail.ts` (`decodeFluidDof`), `view.ts` (`decodeFluidParts`),
    `plateInterface.ts` (`decodeFluidBodies`) and `layer1.ts` still run a 5-tap cross on
    pre-decode dye density. Replace with per-layer depth `z`, a Focus dial `z_f` through the
    2 mm gap, and a linear-light disc kernel of radius `A·|z − z_f|/z_f` (requires updating
    `scripts/stillcloseup.mjs` lines 4/4b/4c, which currently assert the `0.30` mask on
    `'classic'`, or gating behind non-classic / Focus).
    *Audit (2026-12-12 on `origin/main` `16caa876`, no source or check code changed — blocked on owner decisions, cross-domain exports, real-GPU judging, and Claude Code check ownership):*
    (1) *Check ownership:* no Claude Code brief or red check for `38q-2` / `47d` exists on `main`, and `scripts/stillcloseup.mjs` lines 4, 4b, and 4c (lines 146–153, 224–226) explicitly assert the `0.30` screen-radius `dof` mask on `'classic'` (`macroDepth: 0` vs `1` equal within `0.02%` inside `FOCUS_R = 0.25` and differing `> 1%` outside `SOFT_R = 0.42`).
    (2) *Cross-domain exports:* `src/gpu/wgsl/plateFields.ts` (`PLATE_FIELDS`) and `src/lib/lens.ts` (`PlateLensUniforms` / `lensToPlateUniforms`, lines 865–910) only forward `projFocus`, `pupilScale`, `lensStop`, and `cameraOn` (`0` when `settings.camera <= 0.001`) to `src/gpu/plateUniforms.ts:528-541`. Wiring non-classic `lensMode` (when `camera: 0`), `focus` (`z_f`), or `cocScale` / aperture `A` into `wgsl/plate/*` changes cross-domain exports across `src/lib/lens.ts`, `src/gpu/wgsl/plateFields.ts`, `src/gpu/plateUniforms.ts`, and (if a new dial is added) `src/types.ts` + desks/phone/MIDI.
    (3) *Owner decisions & real-GPU eyes:* requires choosing (a) which dial drives `z_f` (`settings.focus` `0..4 mm` in `WebGPUCamera`, `settings.projectorFocus` `0..2 mm` used by `wgsl/glint.ts:243` for `47d-1`, or a new `macroFocus` dial on desks/phone/MIDI) and whether blur uses `A·|z − z_f|/z_f` or `31f-3`/`47d`'s `thinLensCocRadiusPx`; (b) whether `'classic'` and the three closeup looks (`macro-bead`, `cell-bloom`, `lace-run`, all at `lensType: 0`, `camera: 0`, `macroDepth: 0.5–0.6`) change visually (needing real-GPU eyes) or remain gated behind non-classic `lensType`; and (c) per-layer depth `z` and linear-light architecture in `wgsl/plate/*` (where `decodeFluidDof` / `decodeFluidParts` / `decodeFluidBodies` / `backFluid` decode pre-ground dye before `onGround`, `macroDetail`, `thinFilmOver`, and `bubblesDrops.ts`, while expanding `decodeFluidBodies` across a multi-tap disc risks SwiftShader's WGSL compile budget noted in `plateInterface.ts:310-325` and `WebGPUCamera` in `wgsl/camera.ts` already applies `DISC48` in linear light post-plate via `aux.z` when `camera > 0` and `lensMode >= 0.5`).
    (`npm run stillcloseup` queued behind a deploy shard on `owner-mac` under `maclock` for 40 min and was stopped per run rules without drawing.)
    - 2026-12-25, #2332: left to the owner (needs `38q-2-closeup-lens-owner.md`): whether the closeup looks   (`macro-bead`, `cell-bloom`, `lace-run`) should pick a camera lens, and so take this depth of field, and   whether Classic's ring should go the same way. Until then no look changes.
    - 2026-12-25, #2467: left to the owner (needs `38q-2-closeup-lens-owner.md`): whether the closeup looks   (`macro-bead`, `cell-bloom`, `lace-run`) should pick a camera lens, and so take this depth of field, and   whether Classic's ring should go the same way. Until then no look changes.
  - **38q-2b** (M, open): depth of field through a layer's own thickness. `closeLens` holds one disc per
    layer, at the layer's middle; a deep pool (Pool Depth, Layer Depth) has liquid nearer and further than
    that. The real thing integrates the disc over the column the eye looks down, weighted by where the dye
    is (the height field the derive pass already has).
  - **38q-2c** (M, open): a wide disc without the clamp. `CLOSE_LENS_MAX_CELLS` 2.5 and 24 taps hold f/1.4 at
    6x and a Back Depth of 0.05; a deeper back plate or a wider stop asks a disc of tens of cells. Blur a
    prefiltered pyramid of the layer (the glare pyramid of 52-2c is the model) and keep the taps for the
    disc's edge, so the cost stops growing with the radius.
  - **38q-2d** (M, open): shade each tap, then average. `layer1.ts` (contrast of the cover, `macroDetail`, the
    grade, the photograph's `lit1`) and `layer0.ts` run on the averaged colour and cover, and the layers
    are laid over each other in display values. Measured on the dark ground: the blurred back layer is
    +1.9, +2.8, +3.4 (R, G, B) of 255 brighter than the same taps averaged as light. The files were in
    another open PR's hands (#2180), so the mean was left before the shading.
  - **38q-2e** (S, open): the layer's own detail stays sharp on a layer out of focus: the relief, `sharp0` and
    `sharp1`, `macroDetail`, the film over the top (`thinFilmOver`), beads and bubbles are drawn after
    the decode at the pixel itself. They belong inside the same disc.
    - 2026-12-27, #2557: judge it with the light averaged over the disc before it is clamped, and by what the grain lets through and   not by the grain: averaging what is already clamped greys the bright cells, and averaging the grain itself loses the   lightening it does on the whole (0.35 of it left on the back plate, where averaging what it lets through keeps 1.03).
  - **38q-2f** (S, open): Focus only travels the 2 mm between the plates, so it cannot be pulled to a back
    plate set deeper by Back Depth. Let its far end be the back plate's own depth.
  - **38q-2g** (S, open): the specks' thin lens (47d) reads `lensStop`, the closeup's reads the camera lens's
    stop and `lensFNumber`. One stop for one lens: with a camera lens picked, the specks should take it.
  - **38q-2h** (S, open): with the camera pass on and a camera lens picked, the plate's old ring (`dof` in
    `layer0.ts`) still draws under the camera's own depth of field. Zero it there too once the camera's
    blur is checked to cover both layers.
    - 2026-12-27, #2557: no check written; the item is not ready to build. The old ring does still draw with the camera pass on and a   camera lens picked (Depth of Field 0 to 1 moves the outer quarters by 11.83 levels and the middle by 0.00). The item says to   switch it off there because the camera has its own blur, but that blur is blind to Back Depth (38q-2n), so taking the ring   away today leaves a deep back plate as sharp as the front one. 38q-2n first.
  - **38q-2i** (S, open): the lab loses its device for `backPlate: true` without `layerCount: 2` (on main
    too). The lab should set the count or refuse the camera with a message.
  - **38q-2j** (S, open): `npm run leandisplay` loses the device in a cloud session after its first line, on
    main's own code as on this (`--looks macro-bead,cell-bloom`, with and without `PW_WEBGPU=1`,
    2026-12-25), so a cloud session cannot run it before a push. Find what the lean display's lab asks
    that the others do not.
    - 2026-12-26, #2467: (2026-12-26, no code changed): blocked on running `wholeDisplay: true` under SwiftShader (probe queued 15 min behind `reelreader-mac-2`/`reelreader-mac`, run `51907032207` via `scripts/runnerhold.mjs`, then stopped per rules; PR CI does not run `leandisplay`, `filmrings`, or `backband`, so no speculative `shared.ts` edit was pushed). What `leandisplay.mjs` asks that no other lab harness does: `wholeDisplay: true` (lines 139, 154, 163), compiling and drawing the unstripped display (`456,703` B / `8,621` lines vs `102,246–111,178` B lean for `classic`/`macro-bead`/`cell-bloom`/`soap-film`; `scripts/wgsl-entry.ts` builds pipelines without drawing, and `19ak-49` showed SwiftShader crashes in draw threads when the whole display exceeds its limit), plus `lab.create(128, 128)` per look without destroying prior devices (two `device lost` lines when the GPU process exits). In `sweep.yml`, `lab22` last passed on `dfee11341` (run `51323330158`, job `158552140086`: `all passed` in `9 min 26 s`, `39 gates in 82 places`) and first failed on `7047bbc84` (run `51399725241`, job `158816936627`: `device lost A valid external Instance reference no longer exists.` ×2, `mapAsync` `AbortError` after `22 s`); every checked sweep log since (`158954703762`, `159511119399`, `159609648750`, `159877655631`, `159961343956`, `160149558209`, `160197248849`, `160289472907`, `160289472874`) fails identically (`24 s`–`2 min 45 s`, `scripts/leandisplay.mjs:94:26` in `159961343956`/`160289472907`/`160289472874`). Between `dfee11341` and `7047bbc84`, the only `src/gpu/wgsl/plate*` changes are `blurAlpha` in `src/gpu/wgsl/plate/shared.ts` (186 lines changed from `31s-3b` #2002 / `31s-3e` #2027, replacing `W5` with five private `array<f32, 11>` locals `xs`, `wxs`, `ys`, `wys`, `wf`, `blurRamp`/`blurCdf`, and two nested loops; neither ran `leandisplay`) and 18 lines in `layer1.ts`/`finish.ts` (`59-22`). Cleared by testing `wholeDisplay: true` on SwiftShader (without `blurAlpha`'s `array<f32, 11>` locals, plus checking the `+1418/-227` growth in `src/gpu/wgsl/plate*` since `dfee11341`).
  - **38q-2k** (S, open): in the closeup a thin dye on the dark ground reads past the screen's white (733 of
    the patch's pixels at 254 or over with a density under 0.5), and a dye colour over 1 on the lamp reads
    white. The check lays patches that stay under it; the plate's exposure there wants a look.
  - **38q-2l** (S, open): the check places the disc's width, not its shape. A Gaussian, a thin ring, a square
    and a four-tap cross of the same spread each pass 5d to 5f (review, 2026-12-25), because the dye field
    is smooth at the disc's scale. Draw one bright dot on the back plate and read the disc's flat face and
    its edge from the picture.
  - **38q-2m** (S, open): the check fills the plate's uniforms itself, so it does not ask whether the app's
    frame hands the plate its camera lens (`src/engine/frame/draw.ts`, the plate context's `cameraLens`,
    `cameraOn`, `projectorLensDials`). A line in the app's own harness: pick a camera lens in the closeup
    and read `closeLens` off the plate.
  - **38q-2n** (S, open, a design question before it is a build): with the camera pass on, Back Depth does nothing to the
    camera's own depth of field. The camera blurs by Focus and Aperture against one height a pixel, never below zero, and a
    pixel that sees the back plate through the front one has no height of its own to give. Measured with a camera lens picked:
    Back Depth 0.05 and 0.5 give the same picture's blur to every digit (0.81 and 2.24 levels). Two ways: the back plate put
    through the closeup's own disc before the camera, at the camera's stop, or a signed height so that below the front plate
    can be said.

- **38q-1e** (XS, open): read the glare's cost at 4K on a real GPU
  (`docs/plan/needs/38q-1e-glare-cost-mbp.md`): 24 passes for 22, the added ones tiny.

- ~~**38r. The rest gap**~~ (shipped: part 1 at 6 mm, #613; part 2, 2 mm, #641, with 38r-6,
  38r-7, 38r-8 and 38r-9). `DISH_GAP_METRES` (`src/lib/turntable.ts`) is the gap's one number,
  2 mm in the middle at rest, and every reader of h₀ follows it; the owner chose the real 2 mm
  pace everywhere and judged the films 2026-10-31 ("That looks fine"). Story in
  `docs/plan-shipped.md` §38r. Its leftovers:
  - **38r-1. Does a sandwich slosh?** (S to decide, M to build). `lib/slosh.ts` solves a
    6 mm layer with a free surface (`SLOSH_REST_DEPTH`): between two glasses there is none,
    and at 2 mm its floating lens (`SLOSH_LENS`, 3.4 mm) would be deeper than the water
    under it. Either the tilt's slosh is the open dish's, or on the sandwich it is the thin
    gap's creeping flow. The owner's call.
    38v (2026-11-21): where it goes: `addSlosh` (`forces.ts:584-599`) runs after `thinProject`
    (`fluid.ts:940-950`), so its push is not divergence-free in hu and dye piles at the oil's
    rims, though the face carry still conserves it. If the slosh stays on the sandwich, hand
    it to the thin solve as a driving speed. Check: in `npm run thingap`, |∇·(hu)| at the
    no-slosh level and the rims' dye gaining under 1% in 10 s. (M; Low; from RS-7.)
  - **38r-3. A Gap dial** (S). At 2 mm water's drag time is a third of a second, not three:
    a push fades nine times sooner. If a look wants the old glide, the honest dial is the
    gap itself, not a stand-in for inertia.
    (2026-10-31: the owner chose Liquid amount and Cover weight over a bare Gap dial, so the
    gap is a result of the plate's volume: taken over by 38r-5.)
  - **38r-4. Frame Sway on the default oil** (S). On a 2 mm film the cover's shear drag is
    three times the 6 mm one's, and #605 measured full Plate Rock leaving the glass inside
    half its room on the default oil (0.489% against 0.487% a frame): Frame Sway 0.5 and 1
    would slide the picture the same.
  - **38r-5. The liquid's amount sets the gap** (M-L; Medium on every look's pace). The
    owner, 2026-10-31: "Do we ever really figure out how much liquid is on the plate?", then
    "make sure the liquid amounts also adjust physics appropriately". Takes over 38r-3 with two
    physical dials, **Liquid** (mL) and **Cover Weight** (g). *Part 1 shipped* (this PR, story
    in `docs/plan-shipped.md` §38r-5): `lib/cover.ts` keeps the ledger (under the glass, the
    rim's bead, run off) and works out the glass: h = V/A while the liquid fills the cover; the
    meniscus pinned at its edge holds 2σ sinθ/h (θ 60°); past that Stefan's settle, solved
    exactly, into a bead of 2πR·(π/4)·l_c² (3.6 mL) and off the dish; a lift past the glass's
    weight draws the bead back. The solver steps it, packs `S.cover`, lays the dome about it,
    and turns a moving cover into flow at the rim; pours add to it; the main readers of the rest
    gap follow it; the dials are on the sheet, the desks, MIDI and the phone's remote. Open:
    - **38r-16d. The air edge's curvature where no height column holds** (S; found landing
      G2). `edgeCurvature.ts` reads κ from three 7-cell columns, the dominant axis's then the
      other's; where neither trio crosses the edge (a finger narrower than a column, the film
      behind the front, an edge near 45°) `wetPrep` falls back to the Sobel divergence of the
      blurred normal, the stencil that read a circle 12% high and seeded the grid's square.
      Replace that fallback with Popinet's (2009) parabola fitted to the cut cells' PLIC
      centroids, and count how many front cells fell back before and after (`airedge`).
    - **38r-16e. Park–Homsy's π/4 on the in-plane curvature** (S; found landing G2). The front's
      Laplace jump is −2σcosθ/h + σκ; Park and Homsy (1984) showed a moving meniscus in a
      Hele-Shaw cell scales the in-plane term by π/4 (and adds the film's Ca^{2/3} to the
      across-gap one). Both are left out: n_max, the bars and the solve agree on σκ as is. Add
      π/4 to the solve and to n_max's formula in the same PR, so the check moves with the
      physics, not its bar.
    - **38r-21. Water's glass is inertial, not Stefan's** (S-M; found in 38r-16's check review).
      Water's settle (halfway in 6 ms) and a pull at hand −0.12 run the radial flow at Reynolds
      numbers of thousands to 1.5e4; the flow's added mass ρπr⁴/(8h), about 2 kg against the
      glass's 1.5 N, would put the half-settle at 40 ms or more. `lib/cover.ts` is viscous only
      (Stefan, as `npm run gap` 14, 20 and 21 hold it); give the cover the unsteady squeeze
      (ρ r² ḧ/h terms) and re-aim the water rows from it. The thick carrier is inside the theory.
    - **38r-17. The rest gap's other readers** (S-M). *Part 1 (the seven readers: `FILM_TOP`,
      `GAP_LC`, `bubbles.gapMetres`, `sheet.h0`, `kickPress`/`dentRadius`, `handEdge`, and
      `opening.ts`'s `dragSeconds`) shipped; story in `docs/plan-shipped.md` §38r-17.* `forces.ts`'s
      `nominal` stays the 2 mm on purpose: it is the old plate's absolute depth drag, so a thinner
      cover already slows it.
      Still open (the 38v half — check first: Claude): the milk's scatter is laid through sd =
      sc·6·gap, 6 mm (`plate.ts:195-208`), and its transmission through about 1 mm
      (`milkTransmission`, `plate.ts:634-641`), where `DISH_GAP_METRES` is 0.002; and the
      glint's `GAP_METRES` (`src/lib/glint.ts:95`). Through the real gap Kubelka–Munk gives R
      = Sd/(1 + Sd), 0.80 at sc 2. Pass `coverMetres` to each. Check: R + T + A = 1 within 2%.
      The owner's judging of the milk: judging skipped 2026-11-29, 54h-2. (S; Medium; from RS-30, RS-28.)
    - **38r-18. The gap field's ceiling is a cap a floating glass does not have** (S). Past
      4 mm (`DISH_GAP_RANGE[1]`, a weightless glass on more than 125 mL) the ledger overflows
      over the rim (`lib/cover.ts` coverSettleTop), because raising the ceiling moves the spun
      dish's swirl tail (`fields.ts` swirlTail). Raise it with that re-measured.
      - 2026-12-22, #1872: the 4 mm ceiling holds; Clock Glass's middle is 3.2 mm.
      - 2026-12-22, #2006: the 4 mm ceiling holds; Clock Glass's middle is 3.2 mm.
      - 2026-12-22, #2097: the 4 mm ceiling holds; Clock Glass's middle is 3.2 mm.
      - 2026-12-22, #2332: the 4 mm ceiling holds; Clock Glass's middle is 3.2 mm.
      - 2026-12-22, #2467: the 4 mm ceiling holds; Clock Glass's middle is 3.2 mm.
    - **38r-19. A press spills, and the bead is a capillary ring** (S to decide). A light press
      (20 Pa) on the default plate pushes 6 mL out, past the 3.6 mL bead, and it does not come
      back: the physics of a flat glass on a flat plate. A watch-glass pair's bowl keeps the
      squeezed liquid up its sides and gravity returns it; if the owner's glasses are a bowl,
      the bead is the bowl's annulus (ρ g Δz back-pressure), not l_c.
    - **38r-20. The glass settles at the Thickness dial's pace, not the liquid's under it**
      (S-M). `coverStep` is told `thinGapViscosity(gapThickness)`, so a dish of poured
      glycerine (about 1000 mm²/s, against 22 at Thickness 0.45) lets the glass down in
      1.4 s where Stefan's τ ∝ μ says about a minute. Give the cover the plate's
      h³-weighted mean of the species' ν (what the thin solve's mobility already reads).
      Found by `npm run flush` (38r-5), whose glycerine settles at the dial's pace. Two
      consequences for that check when this lands: its SETTLE is computed from the dial's ν
      and must take the glycerine's, or its glycerine lines go red; and the glycerine flush
      went from a quarter of the dish to a fifth because water fingered to 0.8 of the
      radius through the too-fast settle (mean front about 0.52), so re-run the quarter
      then and go back to it if the fingers stay inside.
  - **38r-13. The open rim makes a source the solve then has to remove** (M; found in #655's
    38r-12). A divergence-free flow dying under an even drag needs no pressure, yet on the check's
    plate three quarters of b's square sits in the last 2% of the radius inside the rim (0.49 to
    0.5). The likely cause, not yet measured apart: `hsDivergence` takes the cell-centred flux of the
    cells past the rim, which `hsGradient` corrected by the compact face term (an approximate
    projection), so each step the rim hands the next one a divergence its own flow did not make. Make the rim's faces in the divergence the projection's own faces (the
    Rhie–Chow face flux the carries already take, `THIN_FACE`), so a dying flow reads b ≈ 0 there.
    Re-read `rimhold`, `oillift` and `encode`'s residual (its bar is a ratio to b, which then falls).

- **38r-11d** (S, open): `npm run sheet`'s 8b has a floor and no ceiling. It asks that an earlier
  dent settles by at least seven tenths of the spring's share while another is pressed, and
  nothing stops it settling faster than the share (the six rows read 74% to 97% of it today). A
  hold that sums nothing does fail it (`water 25 cells 1.29% against 2.00%`), so the floor is not
  blind; give it the ceiling too (no more than the share, with a tolerance set from the pressed
  dent's rim at that distance), and write the share per liquid as a number, since it is read on a
  run whose own press went through the same hold and so moves with it (2.20% built, 1.97% on the
  Gaussian hold, for water at 25 cells).
  - 2026-12-25, #2332: (2026-12-25, no code changed): blocked on the check-authoring lane — `38r-11d` asks only to edit `npm run sheet`'s 8b assertion (`scripts/sheet.mjs:583-628`: add a ceiling with a tolerance set from the pressed dent's rim at that distance, and replace the live `r.free` reference with per-liquid constants), with no `src/` change; Antigravity never writes or changes checks (`docs/handoff.md`, `AGENTS.md`, same wall as `38r-11c` in #1896 before Claude Code shipped it in #2116). Confirmed `38r-11d` is still open on `origin/main` (`cf39f42e3`; identical `src/lib/sheet.ts`, `src/lib/sheetHold.ts`, and `scripts/sheet.mjs` on this branch): `SHEET_NODE=1 npm run sheet` prints `16/16 ok`, with 8b reading `water 25 cells 1.63% against 2.20%, the default oil 25 cells 4.76% against 5.13%, glycerine 25 cells 6.31% against 6.59%, water across the plate 2.14% against 2.57%, the default oil across the plate 4.94% against 5.19%, glycerine across the plate 6.54% against 6.76%` (74%–97% of `r.free`, floor `0.7 * r.free` only). Cleared by a Claude Code PR adding the ceiling bar, its rim-based tolerance, the per-liquid constants, and the mutant control in `scripts/sheet.mjs`.
  - 2026-12-25, #2467: (2026-12-25, no code changed): blocked on the check-authoring lane — `38r-11d` asks only to edit `npm run sheet`'s 8b assertion (`scripts/sheet.mjs:583-628`: add a ceiling with a tolerance set from the pressed dent's rim at that distance, and replace the live `r.free` reference with per-liquid constants), with no `src/` change; Antigravity never writes or changes checks (`docs/handoff.md`, `AGENTS.md`, same wall as `38r-11c` in #1896 before Claude Code shipped it in #2116). Confirmed `38r-11d` is still open on `origin/main` (`cf39f42e3`; identical `src/lib/sheet.ts`, `src/lib/sheetHold.ts`, and `scripts/sheet.mjs` on this branch): `SHEET_NODE=1 npm run sheet` prints `16/16 ok`, with 8b reading `water 25 cells 1.63% against 2.20%, the default oil 25 cells 4.76% against 5.13%, glycerine 25 cells 6.31% against 6.59%, water across the plate 2.14% against 2.57%, the default oil across the plate 4.94% against 5.19%, glycerine across the plate 6.54% against 6.76%` (74%–97% of `r.free`, floor `0.7 * r.free` only). Cleared by a Claude Code PR adding the ceiling bar, its rim-based tolerance, the per-liquid constants, and the mutant control in `scripts/sheet.mjs`.

- **38r-11e** (S, open): a hold that lapses once a press is 0.16 s old leaves all 16 lines of
  `npm run sheet` green (planted in `src/lib/sheetHold.ts`: `16/16 ok`), because every press in
  the check is held for a kick's 0.15 s (`KICK_HOLD`), the only hold the app asks of the sheet
  today (`src/sim/stepping.ts`). When a longer hold reaches the sheet (a finger resting on the
  plate, not a kick), add a row that holds past a kick's length and reads the dent against the
  same steps with no spring.

- **38r-16f** (S, open): interior air cells directly inside the rim still overfill on steps 2–20 (`maxAirW=1.4825` at hand −0.15, `1.5697` at hand −0.10, e.g. `(9,54)` and `(184,132)`) even with `outFaces=0` on every rim face. Surface tension `σκ` at a 1–2 cell concave indentation drives liquid from interior liquid cells into those air cells treated as infinite `p=0` voids for the full 16 ms step (measured `east=8.88` into `(183,132)`), and `wetAdvect`'s `liquidReach` extrapolates that velocity across air–air faces into the dead-end pocket against the blocked rim before `wetRelax` clears it.
- **38t. Updraft is noise between two glasses** (S; Low-Medium). `snoise(p·0.05 − t)·air·4dt`
  plus a uniform −8dt (`thinGap.ts:348-353`, `forces.ts:224-228`). A draught has no free
  surface to shear between two glasses; a fan acts on an open dish's surface or by cooling
  the glass (38f). Either an open-dish surface shear or a cooling, not a noise.
  *Read again 2026-11-27 (#614):* the air's Blasius stress τ(x) ∝ x^-½ laid whole into the
  open-rim solve is the through-flow 18a-16 removed (Air 0.35 left 0% of the dye). Only its
  closed part may drive the liquid: most of the stress is met by the dish's own pressure
  and an edge curl is left. That is a design to work out on the lab, with `draught`.

Also found, left with their owners: the ferrofluid's dye is moved by two exchanges that
tell it where the black went (`phaseDisplace`, `wgsl/fluid/phase.ts:330-370`) rather than
riding the carrier's velocity; once **29c-9**'s two-fluid solve exists, that velocity
carries it and `phaseDisplace` goes (write it into 29c-9's thread). The closeup drop's pull
is at full share (`ferroDrop.ts:45`) while the layer under it has none (`standing.ts:80`),
and the drop has no μ0Mn²/2 jump at its surface, so it cannot peak in a normal field: for
the closeup's thread after the macro view, with **29a-1..3** and **9t-2**. The straw's
Saffman–Taylor lobes were drawn at a gap 63× thinner than the real one; 15g-12 since counts
Paterson's fingers at the real gap, so a straw fingers only where two or more fit (refreshed
2026-11-21 by 38v; the lobes' area is 15g-19).
The lace film's equation is right but its numbers are in grid units (`wgsl/film.ts:65-72`),
for 20b's thread. The Photograph style's paper is painted (`plate.ts:2750-2767,
3259-3264`; Kubelka–Munk twice through the dye plus a Fresnel reflection is the real
thing). The particles fade by sin(π·age) on a timer (`wgsl/particles.ts:202, 232`), a
rendering device for dye below the grid and not a fluid claim. The lamp's colour hold is
applied after the additive glints and lines, which a lamp's colour cannot reach (for
**35e-3**).

## 38u. A third pass: what is still drawn, scripted or pushed by sound (asked 2026-11-13)

The owner, 2026-11-13: "look through the visualization code to make sure things are actually
based on real physics." Four readers took the plate shader (two halves), the solver's kernels
and the CPU side with the sound's paths; the ferrofluid, the soap film and the closeup's fine
dye were left to their threads. Ranked by how many looks show each, most first. An item that
an older item already holds is named there and only ranked here; `none` means it is new. What
the readers found physical is added to the list at the foot of this file.

Shipped with this pass (the closeup, `npm run stillcloseup`):

- **38u-19. Every dye bends light as tartrazine does, at one wavelength** (S; Low, found doing
  38u-10). `DYE_DN_PER_ABSORBANCE` is tartrazine's dn/dc (0.41 mL/g, arXiv 2503.05105) over its
  peak absorptivity, applied to every dye's summed absorbance; and the index is one number, not
  one per channel. A dye's dn/dc follows its own absorption band (Kramers–Kronig): red light
  is bent more beside a blue-absorbing dye's band than blue light is, a coloured fringe on a
  defocused edge. Measured dn/dc for the palette's dyes (food dyes, ink) and an index per
  channel carried through the derive pass (it writes one path today). Check: `derive` asks two
  dyes of equal absorbance to step the path by their own ratio. none.
- **38u-21. Glossiness has nothing to scale on a real dye** (S; Medium, found landing 38u-10,
  2026-11-27). Glossiness multiplies the slope the optics read (`plateTransmit.ts`
  reliefGain), and what a slope does to transmitted light goes as the index step across it.
  At the dye's measured index that step is about 1500 to 3400 times under the old stand-in,
  so on a dye-only look Glossiness at 1 darkens 0.00% of the plate (`npm run nolight` line 2, which
  now asks its "darker" half at Dye Index Boost 3210, the level wash's old stand-in). The
  dial is honest and nearly inert at the default. The real relief is the liquid's surface, not its dye: feed reliefGain the
  height field's slope (31s-1) once 31s-2 traces light through it (meanwhile the dial's help
  says that on dye alone it shows only with Dye Index Boost up, shipped with 38u-10). Check: `nolight` line 2 at Boost 1 on a plate
  whose surface slopes darkens over 0.20%.
- ~~**38u-11. Glass Smear slides the cover glass along a noise path, always**~~ — **Shipped
  2026-11-15** (the story is in `docs/plan-shipped.md`). Default 0; the 22 looks that slid
  carry the slide as an LFO 1 cord whose top is their old speed; `npm run glassstill`. The
  direction is still a noise path (**38u-17**).
- Ranked here, held elsewhere: the black ground paints dye as light (**18b-2**, 23 of 35
  looks); the line between two dyes is a colour difference fed to the pupil (**18e-2**,
  **18e-1**); the gooey contrast curve decides where every edge falls (**18b-4**, the lit
  ground only: the dark ground needs it too).

On in many looks:

- **38u-15. The drain fades the dye** (S; Low). `wgsl/fluid/dye.ts:318-328`: the inward speed
  grows with distance, the swirl is constant, the dye is scaled to 0.62 over 50 frames. A sink
  flows at Q/2πrh and conserves angular momentum (both ∝ 1/r), and the dye leaves by the
  hole. none.
- Ranked here, held elsewhere: Centre Gravity's fixed pull (**18a-4**, 25 looks); Vibration's
  standing wave (**18a-2**, 23 looks, and it moves the dye by 1e-4, a pass for nothing: see
  46); `gapMemory` (**18a-5**); the dye's "evaporation" and the budget (**18g-4**, **18c-2**);
  Updraft (**38t**); the Auto camera's breath (**27a-8-1**); the standing lamp's heat units
  (**27f-9g**: the standing lamp's floor is laid, not worked from the bulb; the projector's
  light is in watts on the sandwich since 38f-3).

Behind a dial at 0, or in one look:

- **38u-9. The drawn textures that are left** (M, one PR; Low-Medium). Each is noise or a hash
  on a clock, drawn over the liquid: ~~Macro Lacing and Lacing's thread on `U.time`~~ (**shipped**:
  read in the grain's carried coordinates, `stillcloseup` `lace-run` 0.000%; still drawn noise),
  ~~Paint Cells~~ (**shipped 2026-11-28**: clumping carried on `grainTex`, `stillcloseup` `Paint
  Cells at 1` 2.056% → 0.000%) and ~~the plate's Cells~~ (**shipped 2026-11-28**: carried on
  `grain0` at 0.000% still; **20c-1** holds the closeup's), ~~Satellite Droplets~~ (**shipped
  2026-11-28**: `microDropsFlow` carried on `grain0` at 0.000% still), Thin
  Film at Film Physics 0 (**38m**, **38n-2**), Colour Body (a chroma grade), ~~the glitter's
  rebirth timer (`SPECK_LIFE`)~~ (**shipped 2026-11-28**: retired for viscous Shields floor-shear
  resuspension `FLAKE_SHIELDS` / `floorLiftRate`, `glint` 29/29), ~~the straw's satellites born
  at a rate and a random angle~~ (**shipped in 15g-12**, `straw` 11/11), the
  round dish's shade and Lamp Warmth's vignette (**38a-2**), Gray–Scott's drift (**26d-6a**).
  Each either becomes its phenomenon (viscous fingers and dewetting for the lacing,
  Bénard–Marangoni cells from the heat field, droplets from the beads) or goes, as Edge
  Detail did. Lacing Run's subject is its lacing, so that one waits for §20's film to draw it.
  38v (2026-11-21): the Lumia's light is fbm through a sin³ (`plate.ts:1985-1995`): §11.7. The
  thin film and the bead cores brighten the backlit plate: 38v-7.

## What is already physical, and should be left alone

The Hele-Shaw solve (implicit 12ν/h² drag, h-weighted mobility on harmonic faces, the open
rim at p = 0, the Brinkman hand, Grunberg–Nissan species viscosity, the two-layer film
drag); the oil's lift from Δρgh²/12ν; the slump (Huppert's gravity current in flux form)
and the two-layer shallow-water slosh; the oil as flux-form Cahn–Hilliard with a curvature
force and conservative Marangoni transport; `lampBoil.ts`. The magnet's field (Derby–Olbert,
checked against Biot–Savart), the Kelvin force at the ferrofluid's Darcy mobility, the
standing film's thin-film Rosensweig model. The bubbles' drainage time (Stefan–Reynolds),
the lace film's thin-film and disjoining equation, the soap film's Darcy flow and its Airy
colour. Beer–Lambert through the dye, Planck and CIE for the lamp's colour, the derive
pass's optical path with real indices, and the projector's drop and bubble bands from the
pupil's acceptance with no highlight. A later pass should not touch these to "tune" a look.

Added by the third pass (38u), read and found physical: the spin's drag in the rotating frame
with its centrifugal term; the Stefan suction in the gap's spring; heat carried as h·T with a
Beer–Lambert source and Kell's density; Blow as τh/2μ; the Oregonator and Keller–Rubinow's
rings; `D_MOLECULAR`, `KAPPA_WATER`, `WATER_NU`, `OIL_NU` and Grunberg–Nissan's mixing; the
bubbles' Taylor–Saffman speed and Bretherton film; Plate Rock and the motor; the milk's
Kubelka–Munk and extinction; `defocusShadow`, `pouredDn` and the indices; `lampField` and
`pupilPass`; the closeup's bubble wall (Snell, Fresnel, total internal reflection); the
glitter's Stokes, Jeffery and Poiseuille; the pH, BZ and Liesegang colours as Beer–Lambert.

## 38x. After the music's hands became cords (38v-1, 2026-11-21)

38v-1 shipped (docs/plan-shipped.md 38v-1): the frame loop's own music hands are cords on
every look (lib/musicCords.ts), on the hands' list (lib/areaCords.ts `AREA_TARGETS`, now
with Press and a whole-plate aim). What the build found still reaching the plate outside
a cord, or still a shortcut, each for its own PR:

- **38x-4. A hand that moves between areas** (S–M; Medium). The block's bass hands took a
  look's bass areas in turn, a new one each kick (`areaForBand`); a cord is aimed at one
  area, so Bass Drop's and Chemical Clock's three bass places each get a third of the
  bloom on every kick. A cord aimed at a band's areas in turn (an `areas` list it steps on
  each opening) would put the whole slug in one place a kick, as before.
  - 2026-12-25, #2361: a cord aimed at a band's areas in turn has no check yet.
  - 2026-12-25, #2467: left out of this PR; no check exists on `main` yet (per `docs/plan/log/2026-12/25-musichands-owed-checks.md`), and stepping a cord through an `areas` list touches `SceneMapping`, sanitisation, presets, and desk/phone controls. Shipped 38x-3 alone as the brief directs.
  - 2026-12-25, #2467: a cord aimed at a band's areas in turn has no check yet.
- **38w-19f** (S, open): with Stefan's law on the old plate (#1802), a press held on springy glass
  (lift's gapSpring 0.02) settles to a gap that is not round: "and is round there" 0.029 at 0.6 R
  against a 0.01 bar (main 0.000), five fingers at the spokes 0.19, "a tap, one frame" at the
  spokes 0.40 against more than 0.4 (main 0.51), and the fast glass and spring-alone lines. The
  same at 30 and 90 frames, so it is a steady shape, not a drain still running. Look at the press
  amount's angular variation, which the floor clamp used to flatten. `npm run lift` on #1802 over
  main.
  - 2026-12-24, #2134: open again. The idea may well be right: a hard `d² < r²` step on a 192 grid   is a staircase no glass disc has, and under Stefan's law (#1802) it stops being hidden by   the floor. To land it needs (1) the far-plate motion above traced and gone, with   `npm run heldpress -- --owed=rim` and `npm run lift` run in the lab before the merge;   (2) the owner's answer on `scripts/lift.mjs`'s two exact-amount lines, which no ramped rim   can meet (a check's inputs and bars move only on that answer); (3) its roundness read on   #1802's drain, the only place the staircase shows (0.029 against the 0.01 bar), so the two   may be best landed together. **38w-19g** (the dye ring lines on #1802) stays open as PR   #2074's log entry wrote it.
  - 2026-12-24, #2097: the held-press non-roundness (`0.029`, `5` fingers, `0.19` at the spokes) is fixed by easing the old-plate press disc's 2-cell edge (`0.001`, `0` fingers, `0.05` at the spokes on #1802). Needs Claude review and check moves at `scripts/lift.mjs:125` and `:142` (which pin exact `−0.004` on every disc cell), plus `38w-19g` before #1802 lands green on `npm run lift`.
  - 2026-12-24, #2332: open again. The idea may well be right: a hard `d² < r²` step on a 192 grid   is a staircase no glass disc has, and under Stefan's law (#1802) it stops being hidden by   the floor. To land it needs (1) the far-plate motion above traced and gone, with   `npm run heldpress -- --owed=rim` and `npm run lift` run in the lab before the merge;   (2) the owner's answer on `scripts/lift.mjs`'s two exact-amount lines, which no ramped rim   can meet (a check's inputs and bars move only on that answer); (3) its roundness read on   #1802's drain, the only place the staircase shows (0.029 against the 0.01 bar), so the two   may be best landed together. **38w-19g** (the dye ring lines on #1802) stays open as PR   #2074's log entry wrote it.
  - 2026-12-24, #2332: the held-press non-roundness (`0.029`, `5` fingers, `0.19` at the spokes) is fixed by easing the old-plate press disc's 2-cell edge (`0.001`, `0` fingers, `0.05` at the spokes on #1802). Needs Claude review and check moves at `scripts/lift.mjs:125` and `:142` (which pin exact `−0.004` on every disc cell), plus `38w-19g` before #1802 lands green on `npm run lift`.
  - 2026-12-25, #2332: by the law above a held press on springy glass settles at h0 − a/c on every   cell the spring can hold off the floor, each cell on its own, so the steady gap is the   laid amount's own shape divided by c. At lift's spring 0.02, c is 0.748 a step, and a   cell lands only where its press is over c·h0 (0.022 a step on a 0.03 gap). So under   #1802 the spokes the press amount carries stay in the steady gap wherever the press is   under that, which is the item's "steady shape, not a drain": worked out here, not run in   `npm run lift`. It points at the amount a *held* press lays at the spokes, not at the law.
  - 2026-12-24, #2467: open again. The idea may well be right: a hard `d² < r²` step on a 192 grid   is a staircase no glass disc has, and under Stefan's law (#1802) it stops being hidden by   the floor. To land it needs (1) the far-plate motion above traced and gone, with   `npm run heldpress -- --owed=rim` and `npm run lift` run in the lab before the merge;   (2) the owner's answer on `scripts/lift.mjs`'s two exact-amount lines, which no ramped rim   can meet (a check's inputs and bars move only on that answer); (3) its roundness read on   #1802's drain, the only place the staircase shows (0.029 against the 0.01 bar), so the two   may be best landed together. **38w-19g** (the dye ring lines on #1802) stays open as PR   #2074's log entry wrote it.
  - 2026-12-24, #2467: the held-press non-roundness (`0.029`, `5` fingers, `0.19` at the spokes) is fixed by easing the old-plate press disc's 2-cell edge (`0.001`, `0` fingers, `0.05` at the spokes on #1802). Needs Claude review and check moves at `scripts/lift.mjs:125` and `:142` (which pin exact `−0.004` on every disc cell), plus `38w-19g` before #1802 lands green on `npm run lift`.
  - 2026-12-25, #2467: by the law above a held press on springy glass settles at h0 − a/c on every   cell the spring can hold off the floor, each cell on its own, so the steady gap is the   laid amount's own shape divided by c. At lift's spring 0.02, c is 0.748 a step, and a   cell lands only where its press is over c·h0 (0.022 a step on a 0.03 gap). So under   #1802 the spokes the press amount carries stay in the steady gap wherever the press is   under that, which is the item's "steady shape, not a drain": worked out here, not run in   `npm run lift`. It points at the amount a *held* press lays at the spokes, not at the law.
  - 2026-12-26, #2467: it was opened for the held gap going out of round under #1802's drain law. That   law is not on main and this fix does not use it. Close it unless it is seen without #1802.

- **38w-19g** (S, open): with Stefan's law on the old plate (#1802) and the press disc rim eased (38w-19f), `npm run lift`'s three remaining dye-ring lines stay red on #1802: `and on the fast glass too` (`0.059 at 0.9 of the press, 14 fingers, 0.01 at the spokes`, held `0.069 at 1 of the press, 28 fingers, 0.11 at the spokes`; `0.0006` vs `0.0073` held), `which the gap's spring alone does not do` (fast `0.0028` vs `0.0006`), and `a tap, one frame` (`0.39` at the spokes against `> 0.4`, main `0.51`). Investigate how the shallower Stefan-drained press depth alters the lift's dye ring on `FAST_GLASS` and the 1-frame kick.
  - 2026-12-25, #2332: (2026-12-25, no code changed): blocked on unmerged `#1802` (`38w-19e`, owner decision in `docs/plan/needs/38w-19e-heldpress-lift-checks.md`), reverted `#2074` (`38w-19f`, `#2134`, owner decision on `scripts/lift.mjs:125,142` and far-plate trace), and Claude-owned check fixes in `scripts/lift.mjs` (not reproduced on `origin/main` `74db11097`, which reads `31/33 checks passed` on `npm run lift`; with `#1802` `gap.ts` alone it reads `29/33`, and with `#1802` + `#2074` `28/33`). Traced all three reds on Metal GPU: (1) `scripts/lift.mjs:524,542,544,644` calls `lab.flush(over.dt); await lab.step(1, over);` with default `flushed = false`, running `squeezeUpdate` twice per step (unlike `src/sim/fluidSimulation.ts:2498`, which passes `applied`), so on `main` `FAST_GLASS` the second spring step (`0.00421→0.00441`) creates held-phase inward suction filling `q=0.9` to `m=0.244` (`m=0.000` with `flushed = true`), whereas under `#1802` (`g0.9=0.01315`, `g0=0.00940`) that suction is ~4.5× weaker (`m=0.005`); (2) `dyePress` (`src/gpu/wgsl/fluid/dye.ts`, paired with `mixCarry` in `src/gpu/wgsl/fluid/oil.ts` and `pressDye` in `src/lib/pressRing.ts`) lays a binary `r = R` cliff (`0.0008→0.764`, pure-Node `q=1`: `c=0.3410` for nearest and bilinear alike), generating 28–38 lattice fingers even on `main` (`now` held `q=1`: `c=0.1505`, `35` fingers), and under `#1802` on `FAST_GLASS` the shallower drain pulls that cliff to `q=0.9` (`m=0.530`, `c=0.0613`, `14` fingers, `s=-0.001`), so `most(rim)` picks it over the real spokes at `q=0.95` (`s=-0.841`, `c=0.0198`) and `q=1.0` (`s=-0.779`, `c=0.0168`) while `springFast` reads the same cliff (`q=0.9`: `c=0.0279`, `6` fingers); (3) on `kick` (no `pressCarry`), `flushed = false` cuts `band` 268× (`1.28e-7` vs `3.43e-5` with `flushed = true`, where `main` reads `s=0.31` and `#1802` `s=0.24`), and inside that residual `#1802`'s shallower tap (`g0.9=0.02786` vs `0.02760`, `g0=0.02466` vs `0.02281`) drops spoke mode `m=9` (`1.2e-8→7.3e-9`) as non-spoke `m=10` rises (`1.5e-8→2.0e-8`; `P` peaks at `9, 29, 39`), moving `atSpokes` `0.51→0.39`. Cleared by landing the `#1802`/`38w-19f` owner decisions, fixing `flushed = true` and `most(rim)`/bars in `scripts/lift.mjs`, and (if softening the `r = R` cliff) updating `dyePress`, `mixCarry`, and `pressDye` together to preserve `PLAN 15d` oil-dye parity.
  - 2026-12-25, #2467: (2026-12-25, no code changed): blocked on unmerged `#1802` (`38w-19e`, owner decision in `docs/plan/needs/38w-19e-heldpress-lift-checks.md`), reverted `#2074` (`38w-19f`, `#2134`, owner decision on `scripts/lift.mjs:125,142` and far-plate trace), and Claude-owned check fixes in `scripts/lift.mjs` (not reproduced on `origin/main` `74db11097`, which reads `31/33 checks passed` on `npm run lift`; with `#1802` `gap.ts` alone it reads `29/33`, and with `#1802` + `#2074` `28/33`). Traced all three reds on Metal GPU: (1) `scripts/lift.mjs:524,542,544,644` calls `lab.flush(over.dt); await lab.step(1, over);` with default `flushed = false`, running `squeezeUpdate` twice per step (unlike `src/sim/fluidSimulation.ts:2498`, which passes `applied`), so on `main` `FAST_GLASS` the second spring step (`0.00421→0.00441`) creates held-phase inward suction filling `q=0.9` to `m=0.244` (`m=0.000` with `flushed = true`), whereas under `#1802` (`g0.9=0.01315`, `g0=0.00940`) that suction is ~4.5× weaker (`m=0.005`); (2) `dyePress` (`src/gpu/wgsl/fluid/dye.ts`, paired with `mixCarry` in `src/gpu/wgsl/fluid/oil.ts` and `pressDye` in `src/lib/pressRing.ts`) lays a binary `r = R` cliff (`0.0008→0.764`, pure-Node `q=1`: `c=0.3410` for nearest and bilinear alike), generating 28–38 lattice fingers even on `main` (`now` held `q=1`: `c=0.1505`, `35` fingers), and under `#1802` on `FAST_GLASS` the shallower drain pulls that cliff to `q=0.9` (`m=0.530`, `c=0.0613`, `14` fingers, `s=-0.001`), so `most(rim)` picks it over the real spokes at `q=0.95` (`s=-0.841`, `c=0.0198`) and `q=1.0` (`s=-0.779`, `c=0.0168`) while `springFast` reads the same cliff (`q=0.9`: `c=0.0279`, `6` fingers); (3) on `kick` (no `pressCarry`), `flushed = false` cuts `band` 268× (`1.28e-7` vs `3.43e-5` with `flushed = true`, where `main` reads `s=0.31` and `#1802` `s=0.24`), and inside that residual `#1802`'s shallower tap (`g0.9=0.02786` vs `0.02760`, `g0=0.02466` vs `0.02281`) drops spoke mode `m=9` (`1.2e-8→7.3e-9`) as non-spoke `m=10` rises (`1.5e-8→2.0e-8`; `P` peaks at `9, 29, 39`), moving `atSpokes` `0.51→0.39`. Cleared by landing the `#1802`/`38w-19f` owner decisions, fixing `flushed = true` and `most(rim)`/bars in `scripts/lift.mjs`, and (if softening the `r = R` cliff) updating `dyePress`, `mixCarry`, and `pressDye` together to preserve `PLAN 15d` oil-dye parity.
  - 2026-12-26, #2467: the same: its three red lines were read on #1802's solver.

- **38w-3f** (L, open): the shear layer under a pour film. The fingers of 38w-3b are measured not to come from the film's thickness (this entry's table), so what is left is Roché's: the surface runs outward over a return flow, and vortex pairs form at the edge of the corona where the surface flow stops. That needs the film's surface velocity and the bulk beneath it as two coupled layers (a surface layer and a return layer exchanging momentum through the depth), not one depth average. Start on the CPU at the check's plate as this entry did, with the check's own two measures, before any shader; build nothing on the GPU until a model reads 0.1 there with the control under it. Its contract in `scripts/pourstreaks.mjs` (line 2 is owed until `solver.pourFilmThickness` exists) names the wrong field for this and is renamed in the PR that builds it, with the bar unchanged. It takes the place of the return-current item the film's own PR found ("the surface flux carries the background dye outward with no return flow below it"), which was filed under an id a second item was also given and went to the archive as shipped when #1937 shipped that second item (`docs/plan/archive/38-realism-audit-2.md`); the return current was never built.
  - 2026-12-25, #2332: answered on the CPU as asked. The flow under the film, with depth, a return flow and inertia, reads 0.005 on the check's plate at the plate's viscosity (bar 0.1), and irons out a seeded ripple. Do not build a second layer on the GPU for fingers. What remains is the owner's call in 38w-3g and, if wanted, the resolved run of 38w-3h.
  - 2026-12-25, #2467: answered on the CPU as asked. The flow under the film, with depth, a return flow and inertia, reads 0.005 on the check's plate at the plate's viscosity (bar 0.1), and irons out a seeded ripple. Do not build a second layer on the GPU for fingers. What remains is the owner's call in 38w-3g and, if wanted, the resolved run of 38w-3h.

- **38w-3g** (owner's call, open): what line 2 of `pourstreaks` should ask. The plate carries its liquid as a thin gap with a viscosity floor of 0.05 Pa·s (`src/gpu/fluid/layer.ts`), fifty times water's, at 1 mm: a regime in which a pour's film physically spreads round (this entry and 38w-3b). The fingers of milk on water belong to a deep, thin, fast liquid. Three ways on, none taken here: (a) keep line 2 owed until the plate has an inertial regime of its own (a pool several mm deep at water's viscosity, with the surface layer resolved; nothing of the kind is planned); (b) the owner decides the pour on this plate is right to spread round and line 2 is retired by the owner's word; (c) 38w-3h below first. Needs file `docs/plan/needs/38w-3g-streaks-owner.md`.

- **38w-3h** (L, open, behind the show): resolve the boundary layer once, offline. A CPU run of an axisymmetric-plus-perturbation or a small 3D sector of water, cells of 0.05 mm through the top millimetre, to see whether vortex pairs appear at the edge of the transparent zone at all and at what Re they stop. Only if they do is there something for a shader to carry (as a closure: where and how strongly the surface flow rolls up). Not a plate-time model.

- **38w-3i** (S, open, with whatever answers 38w-3g): a false positive of the streak measure. A single notch (one dry spot closing off centre) reads 0.06 to 0.08 in modes 6 and 7, two thirds of the bar. Line 2 is safe today because its bar is 0.1 and the pour does not dry the plate, but a later change that does should open the picture before trusting the number. A count of how many of the five rings agree on the top mode, or the spread of the contrast around the ring, would tell a notch from fingers; not added here (the check is not to be moved while its line is owed).

- **38w-33-pace** (S, open, Claude): `npm run splitcarry`'s "thin: and cheaper" line is red in the cloud, on main
  and here alike (1.10 on main, 1.11 here, bar 0.95, each run alone on the machine): the one-pass carry of the two
  shares is no cheaper than four passes on the software adapter today, where it was 0.78 to 0.89 when written.
  The other 21 lines pass. **Pass mark:** the line green with its bar as it is, or a reading on a real GPU that says
  which way is cheaper there.
