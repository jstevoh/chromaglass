# 30. Shaping the sound and the MIDI: what Imaginando's VS rig showed (2026-10-11)

*Asked 2026-10-11: the owner shared Imaginando's post of an iPad running FRMS (a
granular synth) and GRFX (granular effects) inside AUM, driving visuals made in VS, as
an improvised audio-visual set, and asked what ChromaGlass should change or add. The
owner put all of it into the plan the same day.*

**What VS is.** Imaginando's visual synth: up to eight shader layers with blend modes,
four voices a layer, four LFOs, two ADSR envelopes a layer and one modulation matrix.
Its audio modulators either follow peaks (gate) or follow a band picked by dragging on
a live spectrum, each with threshold, gain, attack and release. It reads MIDI notes,
velocity, CC, clock and Program Change, keeps time on its own clock, MIDI clock or
Ableton Link, plays playlists with a duration and a fade per entry, and sends NDI,
Syphon and Spout. FRMS and GRFX are the sound side and have nothing visual to borrow.
AUM is the iPad host: it routes audio, routes and filters MIDI through a matrix, and
keeps everything on Link.

**Where ChromaGlass already stands.** The patch bay is VS's matrix (sources onto any
setting, bipolar depth, per plate: `SceneMapping` in `types.ts`); the named kick, snare,
hats, bass, note and eight bands are its audio modulators; the set list and the
sequencer are its playlists; MIDI learn, clock and timecode come in; Record is its
recorder; and Art-Net puts the plate on the room's lights, which VS does not do at all.
The gap is in how a sound or a note is shaped before it reaches a setting.

**Ranked.** By what a performer gains for the work; each is briefed by Claude with its
check written first and built by Antigravity. None moves the whole frame by default
(the owner's rule), and every reading is a fast one (the owner's rule for sound patches).

1. ~~**30a**, below: shape each sound cord.~~ (Shipped; `npm run soundcords`.)
2. ~~**14t-pc**: Program Change picks a look or a set-list item.~~ (Shipped; `npm run soundowed`.)
3. ~~**24.3**, moved up: notes as voices, with an envelope per note and notes as a source.~~ (Shipped; `npm run soundowed`.)
4. **13.5-link** before **13.5-osc**: Link first.
5. ~~**30b**, below: LFOs and envelopes you set.~~ (Shipped; `npm run soundowed`, `30b-loop` open.)
6. **13.4-ipad**: playing from an iPad in AUM, written up and tried once.
7. **13.7-ipad**, later: an AUv3 bridge for iPad hosts.

NDI, Syphon and Spout out (13.2, 13.3) stay where they are: VS ships all three, so a VJ
expects them. The lights (14q, R8, 14m) stay next. §23 has VS's price.

**Re-read 2026-10-24 (VS 2).** The owner sent VS 2's page and asked what to bring in;
nothing in the list above had shipped. VS 2 shows one thing new to this plan: each
layer listens and modulates on its own. That is **25h** (areas that listen for
themselves), and it goes first, since it answers the owner's same-day ask for parts of
the plate reacting to the music and more varied palettes. The rest folds into items
already here: chords placed across the plate (24.3), a smoothed random and a restarted
LFO (30b), a live picture poured in as dye (§13 step 6, video in) and a portrait clip
(34f). The order now: 25h, 30a, 24.3, 30b, 14t-pc, then the rest as above. Not copied,
as before: the shader editor and imports, the feedback layer, and anything that moves
the frame; VS's oscilloscope and audio-visualizer shaders are 34c and 34d's (the
analyzer look; Chladni figures, real physics). Pricing was left out at the owner's word.

## ~~30c. The controller's pads play the liquid~~ (shipped 2026-11-27)
- **30c-1** (S) The laptop remote's phone (useRemote, remoteProtocol) has no pads: the
  phone stage's Pads play the phone's own plate only. A `pad-hold` message, with its
  lift, would put the grid on the remote too.
- **30c-2** (S, named shortcut) A held drip of a viscous liquid waits at most 3 s
  (`DRIP_MAX_S`); syrup really drips about every 29 s at the same squeeze. Replace with the
  real wait, shown (the pad's LED, or the plate, swelling with the drop forming at the
  tip) so a long wait does not read as a dead pad.
- **30c-3** (S, needs the board) The device-control buttons Bank ◀ ▶ are bound as notes
  0x3C and 0x3D on channel 1 from Akai's protocol; on the owner's APC40 mkII, check they
  arrive there (learn shows it) and that Track Select's LEDs light the pick.
- **30c-4** (M) The tool rows lay where they land and stay: a Pour held while the pad's
  lane is pressed again at another height could move the stream (a hand carrying the
  bottle), and Splatter's direction could follow the hit's column (a flick across).
- **30c-5** (S) A layout that claims more than the grid (51h's projector layout wants the
  crossfader and the Activator, Solo and A|B rows): `isGridBinding` is one set for every
  layout; give each layout the sources it lays, so switching away gives them back.
## ~~30a. A sound cord has only a depth~~ (shipped 2026-10-26)
- **30a-1. The dragged band on the cast display and the phone remote.** Decided with 30a:
  on a second screen attached to the laptop (`StageMirror` in `CastDisplay.tsx`), the
  projector mirrors `#liquid-canvas` directly, so it shows the laptop's fold (including
  dragged-band cords) frame for frame. A standalone network `CastReceiver` rebuilds
  `AudioData` from `CastAudio` on the wire with no spectrum behind it (`liveValue`,
  `sceneMap.ts`), so `sound` cords fold and gate there while `bands` cords (fixed or
  dragged) read nothing, matching fixed `bands` cords today. Carrying evaluated `bands`
  cord readings over `CastAudio` if standalone receivers need `bands` patches remains open here.
- **30a-2. Found in the review of #511.** (a) Shipped with it: an area cord on a dragged
  band read 0 for the whole of a look fade (the range was kept per mapping object and a
  fade builds every object again each frame); `AreaHands` now keeps the `BandRange` with
  the cord's gate, and `areacords -- --node` holds it. Open: (b) `soundcords` has no line
  that holds the drag's `AutoRange` minimum span against a quiet, narrow band (its tape's
  band5 always swings far over 12 dB, so a 12 dB span passes); (c) `BandStrip` never
  resets its `BandRange` when the band changes, so after a drag its live level reads
  against the old band's range until it catches up; (d) the rule for when a cord gates is
  written out twice in `SettingsPanel.tsx` beside `gated()` in `areaCords.ts`; import `gated`.
- **30a-4. The patch bay re-renders about 65 times a second while it is off screen
  (found by #546, 2026-10-30; carried 2026-12-05).** #546 counted about 2,500 DOM writes a
  second from the patch bay mounted off to the side of the desk, the same with and without
  #511's strips, so it is the bay's own React state changing every frame, not the strips.
  *Measure:* React's profiler (or a MutationObserver count, as `stripdraw` counts draws) on
  Bass Drop with the bay off screen, on main; then hold the bay's live readings in refs read
  by the strips and the meters, so its tree renders only when a cord changes.

## ~~30b. The LFOs and envelopes are fixed~~ (shipped 2026-11-08)
- **30b-loop. A recorded song's onsets driving `Modulators.trigger`.** In `soundowed.mjs` the drum loop is written out; the ear's kick and snare onsets call `trigger('kick')` and `trigger('snare')` in `Modulators.step`, and a check line feeding a recorded song's analysed onsets through the ear to `trigger` remains open here.

**Not copied.** A shader editor and imports from Shadertoy, ISF or GLSL Sandbox: the
plate is a simulated liquid, not a stack of shaders (the owner's rule to model the real
phenomenon), and VS sells pasting shaders made by a chatbot, which fails the rule that
nothing in the app seems like AI. The "Business Plan" section below used to list
"custom ISF shader imports" as a Pro feature; the owner dropped it on 2026-10-11. A feedback layer: the liquid already carries its own memory. The tunnel in
the post's video, which zooms the whole frame on the sound: frame motion, off by default.
ChromaGlass itself as an AUv3 inside AUM: the plate needs WebGPU and more memory than an
audio extension gets (inferred), the same reason as §13's "not doing a plugin inside
the host"; 13.7-ipad is the part of it that fits.

## 48f. Faraday waves: the music's shake stands up as a pattern (shipped 2026-11-21)

Idea 48f of the visuals the music moves, picked by the owner 2026-11-21 ("anything that can be impacted by the music
itself. Like the standing-wave patterns"), written here beside the cords because it is
one: the music reaches it only through Music Shake, a cord from the bass onto Shake. The
story is in `docs/plan-shipped.md` under 48f. Open:

- **48f-2. The saturation's coefficients, derived** (M). *Shipped 2026-11-28: dropped heuristic `FARADAY_S0 = 0.6` for derived Zhang & Viñals (1997) cubic saturation (`faradayCubicScale`), Tadjbakhsh–Keller / Concus nonlinear detuning (`faradayDetuneNL`), and Fourier 3-wave 2ω resonant triad `faradayTriad` (`K2w`, suppressing 60° hexagons and selecting 2-peak squares at 40/50/100 Hz under `faradayAdvance`'s 2×2 Floquet ETD1 step; `scratch/measure-faraday.mjs`: 40 Hz `ku=0.209, peaks=2`, 50 Hz `ku=0.179, peaks=2`, 100 Hz `ku=0.241, peaks=2`).*
- **48f-3. The dish's wall** (M). The grid is periodic over the plate's square; a real
  dish's rim pins the pattern and launches its own meniscus waves at the drive's own
  frequency. Lay the rim (lib/rimMask) as a wall in the step. *Tried 2026-11-28/29 (PR #1065's
  first version, taken out before it merged; the owner chose 2026-11-29 to ship the rest without
  it): a damping outside `OPEN_RIM` at 2.2× the growth rate, which swallows what reaches it where a
  brim-full dish (Douady 1990) reflects it. Measured on SwiftShader at 40 Hz, 3× the threshold: growth
  1.40/s against the Mathieu rate's 1.85; and since the damping went to nought with the shake, at
  50 Hz the ringing leaked out of the dish and back, dying at 0.66/s against its damping's 1.07/s.
  Held exactly instead (the field zeroed past the rim every substep, the advance starting from the
  masked spectrum): growth 1.11/s; damped at a fixed 24/s, 1.15/s; at 60/s explicit, unstable. The
  zeroing throws away the fast-turning short waves a sharp edge is made of (at the grid's cut the
  detuning turns 8.8 rad a substep), so every hard mask is a sink. A wall that reflects needs the
  disc's own modes (a Bessel basis, or a boundary-fitted step) rather than a mask on the square. The
  first version also carried the meniscus ripples (`faradayMeniscus`, the stroke at k(2f) decaying
  from the rim); bring them back with the wall.*
  *Tried again 2026-12-10 (thread "Remove the cross-hatch over the image", PR #1433, both taken out):
  the inside's image written past the rim every substep, so the exact step sees the wall by symmetry.
  (1) Pinned, the image turned over (−Z(2R − r)): the image jumps where the edge is not yet nought, the
  real-space passes read the jump, and on the Air a one-cell checkerboard grew from the rim in under
  3 s, its mean flow tore the dye and Night Sea went dark (faradaywall: rim 0.40–0.51 of the inside,
  ring-down 1.04/s against 0.82). (2) Free, the mirror (Z(2R − r)), cut to the advance's two-thirds
  before anything read it: no blackout, but the image's kink still left a grid-scale checker and
  straight dashed lines along the grid's rows and columns all through a 45 s film (the lens draws
  curvature, which weighs fine waves by k², so 0.8% of the power past 3 k_c was plain to see), growth
  1.28/s against 1.64 and `npm run faraday` onset 9/11 (ring-down 0.42/s against 1.07). Every image or
  mask on the square loses the edge's short waves; the wall needs the disc's own modes (a Bessel–Fourier
  step) or a boundary-fitted grid, or the real bowl's beach (depth to nought at the rim, its damping
  growing as 1/h), which is smooth and absorbs as a shoaling beach does.*
- **48f-3e. Night Sea's Strength back to real water's** (shipped 2026-12-10, PR #1433). The reel's
  Strength 6 (57-1) bent six times real water's light through the wrapped square's lattice, which the
  owner saw as a cross-hatch laid over the picture; at 1 it is as it was before 57-1, and its beat lock
  measured 0.22 against 0.24 (57-15). Back up once 48f-3 has a wall.
- ~~**48f-4**~~ **Shipped (#1145); its owed check is 48f-13.** **The drive follows the music's pitch** (S–M). *Built 2026-11-28 (`antigravity/pq-cords`):
  sub-bin harmonic-peak fundamental pitch in `lib/audioFeatures.ts` from 40 Hz up, plus
  `pitchShakeCord` / `withMusicPitch` in `lib/shakeCord.ts` and **Music Pitch** in
  `components/phone/PhoneShaker.tsx` (Hits → Pitch onto Shaker on the desk). Open: check owed
  (low bass note vs high note through `pitchShakeCord` onto `FaradayPlate` grows broad vs fine
  cells matching `2π / faradayK(hz)`).* Shaker is a dial; the music only
  moves Shake. A cord from the bass line's pitch onto Shaker would put the big cells
  under low notes and the fine ones under high, which the patch bay has no source for
  yet (a pitch reading as a cord source).
- ~~**48f-5**~~ **Shipped (#1145); its owed check is 48f-13.** **Two frequencies** (M). *Built 2026-11-28 (`antigravity/pq-cords`): **Second Tone**
  (`faradayHz2`) and **Second Shake** (`faraday2`) across Settings, desks, Remote, MIDI Learn
  and Phone (`PhoneShaker.tsx`), `faradayGrowth2` and `faradayQuasiHz` in `lib/faraday.ts`,
  and two-ring Lifshitz–Petrich three-wave triad coupling in `gpu/faraday.ts` and
  `gpu/wgsl/faraday.ts` (default 0 is a bit-exact no-op). Open: check owed (two-frequency
  drive populates both dispersion rings and forms multi-triad quasi-crystals while staying flat
  below threshold and finite at 2 g).* A real speaker playing music shakes at many at once;
  two drive frequencies make quasi-crystal patterns (Edwards and Fauve 1993). The step
  takes one.
- **48f-5a. Derived two-frequency triad coefficients** (M). 48f-5's three-wave coupling `g2`
  and de-pinned two-ring Lifshitz–Petrich profile set the dimensionless triad scale `α₀ = 1.05`
  rather than deriving the quadratic coupling and phase-dependent detuning from the layer's
  hydrodynamics (Zhang and Viñals 1997b, *J. Fluid Mech.* 341, 225), as 48f-2 tracks for the
  single-frequency cubic.
- **48f-13. The three known-answer checks #1145 left owed** (S; found 2026-12-05 marking
  48f-4, 48f-5 and 48r shipped). #1145 re-carried #1096's cords onto main with these owed:
  (1) 48f-4, a low bass note and a high one through `pitchShakeCord` onto `FaradayPlate` grow
  broad and fine cells matching `2π / faradayK(hz)`; (2) 48f-5, a two-frequency drive fills
  both dispersion rings and forms multi-triad quasi-crystals, flat below threshold and finite
  at 2 g; (3) 48r, a sine-to-sawtooth sweep at one pitch lifts `timbre` while `pitch` holds, a
  chord change moves `harmony` while a held chord stays near 0, and `majorMinor` separates
  major from minor triads. Each a node line or a lab line, with a control that turns it red.
- **48f-5b. The Second Tone on the complex amplitude** (M). *Found 2026-11-29 landing 48f-2:*
  48f-5 was built on the real amplitude u, and 48f-2 made the wave complex (Z = u + i v in the
  first drive's half-frequency frame, stepped as the exact Floquet pair k, −k). A ring the second
  tone pumps turns in that frame at half the two frequencies' difference, so the two do not share
  one Z by a merge. Until this lands, a second tone switches the kernels to 48f-5's real-amplitude
  step as it was built (`second` in `faradayCubic`, the Hermitian branch in `faradayAdvance`), with
  48f-2's derived cubic scale at the rings' geometric k in place of the old `FARADAY_S0`. The real
  thing: each ring's Floquet pair in its own drive's frame, the triad between them carried by the
  frames' beat, the strobe reading each ring at its own phase. Check with 48f-13's line (2)
  (both rings fill, flat below threshold, finite at 2 g).
- **48f-6. The strobe's phase** (S). *Shipped 2026-11-21 as Rock; story in `docs/plan-shipped.md` under 48f-6.*
- **48f-7. A look that opens shaken** (S). No look sits on the shaker yet, so every look
  opens as it did; a look built for it (Shaker on, Music Shake set) would show the
  feature without a hand on the desk. It needed the owner's judging first (docs/judging.md
  §140; judging skipped 2026-11-29, 54h-2).
- **48f-8. The mean flow, derived** (M). *Shipped 2026-11-28: replaced heuristic `Γ` with Vega, Knobloch & Martel (2001) Poiseuille floor friction `faradayFloorFriction` (`r = 3ν/h²`) and Eulerian streaming `faradayStreamingGamma` (bottom Stokes slip + free-surface stress, plus progressive streaming `∇²v ∇u − ∇²u ∇v` in `faradayForce`; `scratch/measure-faraday.mjs`: `20 Hz 4× flowIn=316um/s, flowRim=223um/s`, `12× flowIn=2415um/s`).*
- **48f-9. The pattern moves** (M). *Shipped 2026-11-21: it rides the plate's flow, streams
  its own mean flow, breaks up and re-forms at high drive, and Strength throws its light past
  real; story in `docs/plan-shipped.md` under 48f-9.*
- **48f-10. The streaming carries the dye** (M). *Shipped 2026-11-28: `FaradayPlate.meanFlow` (`zu`, m/s) scaled by `perSecond / PLATE_METRES` into `addFaraday` (`wgsl/fluid/forces.ts`, `fluid/passes.ts` `applyFaradayForce`) on `forces` before `thinProject` (and on `!thin`), with `coupled` skipping duplicate `zu` self-advection inside `faradayCubic`; `scratch/measure-faraday.mjs`: `90 Hz 1.4 g 4 s stillVel=0, shakenVel=0.02183, dyeMeanDiff=0.0015, dyeMaxDiff=0.1579`, and `npm run faraday` `again: mean |Δ| 9.16 levels`. Check update owed on `scripts/faraday.mjs` (`again`).*
- **48f-12. Lasting defect chaos** (M). *Shipped 2026-11-28: complex envelope + VKM progressive streaming keeps defects forming and gliding at `12×` past 10 s instead of locking (`npm run faraday`: `12× late 0.733 (0.940 without mean flow)`; `scratch/measure-faraday.mjs`: `4× late=0.997, 12× late=0.749`). Check update owed on `scripts/faraday.mjs` (`late < 0.8` instead of `> 0.9`).*
- **48f-11. Folds drawn as caustics** (S). Where the waves are steep enough to fold the
  light (det(I + D′H) below nought) the plate draws dark (wgsl/plateFaraday.ts); a real
  caustic is the sum of the sheets that land there, brighter not darker. At Strength 4 the
  mean brightness falls 3.5% (`npm run faraday`), part the aperture's real loss and part
  this. Sum the folded sheets' light instead of zeroing it.

## ~~48c. Bioluminescent trails: the water glows where it is sheared~~ (shipped 2026-11-21)
- **48c-4. The display's fragment stage is at its storage-buffer limit.** The glow's light
  (binding 26) is the display's eighth read-only storage buffer in its fragment stage, after
  48f's surface (binding 25): the eight every device gives without asking (`gpu/device.ts`
  asks for no more). The next field the plate draws must pack into a buffer already bound
  (the glow's light and the Faraday surface fit one array) or be a texture.
- **48c-9. The five checks 48c-1, 48c-2, 48c-3, 48c-7 and 48c-8 shipped without** (S–M,
  found 2026-11-29 landing PR #1080). Each was measured by a throwaway probe (the numbers are
  in the PR) and `npm run glow` holds the old behaviour, but nothing holds the new: add to
  `scripts/glow.mjs` (1) a Plankton pour lays a patch that the water carries and a Water pour
  thins, and none survives past the open rim; (2) the same stroke lights brighter in syrup or
  glycerine than in seawater, by the ratio of their viscosities' stresses; (3) a dye over the
  glow dims it by Beer–Lambert at each channel's own absorbance (red dims the blue most); (4)
  wave and flow strain together light more than the larger alone, as one tensor; (5) a held
  standing wave gathers plankton under its nodes (the probe's 22× nodes over antinodes).
