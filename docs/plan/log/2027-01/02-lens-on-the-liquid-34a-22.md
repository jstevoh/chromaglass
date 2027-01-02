# 34a-22: the Physics Lens rebuilt on the liquid, Oobleck first

Ships: 34a-22a

The owner's review of the week's looks found that the Physics Lens materials (lens types 0 to 9)
are painted by formula over the plate: rings, cells and sparkle made from the clock, a noise
function and the sound's level, not from the liquid. That breaks the standing rule that the
physics is real at the core. The owner asked for all of them to be rebuilt now (Fractal Tunnel,
type 10, stays an effect). This is the groundwork and the first lens on it.

**The groundwork.** The lens pass can now read the plate's own surface (the buffer the Physical
light already reads: per cell the slope, the height in metres, the liquid's depth, the film, the
index, the curvature and the oil) at binding 14, and knows the plate's turn, zoom and centre, so
a lens samples the liquid under the pixel it draws. `src/gpu/wgsl/lensSurface.ts` is the reader
and the shared optics; `src/gpu/wgsl/lenses/` holds one file per lens type, one owner each, and
`REBUILT_LENSES` names the ones that are built. A rebuilt lens keeps no last frame and reads no
clock, sound or noise; the formulas stay in `physicsCartridges.ts` and are not drawn for a
rebuilt type. Under Classic the plate writes its surface only while a rebuilt lens is up.

**Oobleck.** The pool is wet cornstarch under one soft lamp beside the dish: its body colour by
Kubelka and Munk with Saunderson's surface correction, its relief by Lambert on the real slopes,
its sheen the lamp's own image by Fresnel. Music reaches it only through the shaker and the cord,
which move the liquid.

**What it measured** (`npm run lensreal`, in the lab, 256 cells):
- On a level dish, plain, dyed, mixed 0.6 with the plate on Classic and on Physical, the lens is
  the optics worked by hand within 0.00015 (bar 0.0005). On a known tilted plane of slope 0.016,
  0.00005 at true relief and 0.00010 at lift 14 (the same bar); the slope handed to the lens is
  the one laid within 0.0000043.
- A dye disc sits where the plate draws it within 0.12 texels at rest and 0.20 turned 0.7 rad,
  zoomed 1.6 and moved (bar 0.5; the formulas' own reading of the plate is 36.7 texels off there).
- A still plate is a still picture: on a dyed, tilted dish 0 of 65,536 texels change with the
  clock, every sound value and the music's colours at other values. The control is a lab lens
  that reads the clock, the bass and the first colour: all three move (0.73, 1.00, 0.40), in all
  65,536 texels. (The formulas are no control: each keeps its last frame and never repeats.)
- Handing the surface changes no texel of the Classic plate.
- Before: the look's shake (0.14 at 24 Hz) is under the Faraday threshold, so the dish is flat
  (slope 0.0000095 rms) and every shape on screen was the formula's. After: shake 0.44 stands
  waves of slope 0.118 rms, 0.254 at the steepest, height 1.00 to 3.01 mm, and the lens shows
  them (brightness 0.145 to 0.583 against a mean of 0.219).
- A fault found on the way and fixed: a lens picked while its shader was still being built was
  drawn by the old lens's shader with the NEW lens's dials and palette. It is now the old lens
  whole until the new one is ready (the fault put back differs in all 65,536 texels).
- Three faults the review of this change found, fixed, each with a line that fails with the
  fault put back. The room's dimmer dimmed the pool twice (the lamp in the lens and again in the
  finish): at a dimmer of 0.7 the mixed dish read 0.032 from the sum by hand, now 0.00008.
  Leaving the rebuilt lens drew the bare plate for the frames the next shader took to build,
  because the surface was dropped at once: the frame now keeps it while a rebuilt lens's shader
  is the one drawn (0 texels differ from that lens's picture; dropped, all 65,536 do). A
  visitor's edit with a mistake in it froze the dials of the last good shader: they answer
  again (the picture at the new dials equals the good lens's there to the bit; frozen, 0 texels
  moved).

**Shortcuts, stated.** The lamp is one disc, not a room, and its light on the pool is the
on-axis formula for a disc (34a-22h); the rest of the optics has none. The pool's scattering and absorption constants are
stated in `oobleck.ts` and are a cornstarch suspension's order of size, not a measured sample.
The liquid stands ordinary Faraday waves, not yet the fingers and holes of real cornstarch
(34a-22d).

**Seen on the way.** The lab draws the lens pass on the cloud's software WebGPU (this check, and the Fractal
Tunnel's own steadiness check on main) without losing the device, so the device loss reported with the lens on
in the app (19ak-a9b, another session's) is in the app's path, not in the pass. Not fixed here.
The ids 34a-20 and 34a-21 are Antigravity's; this work is 34a-22.

## Found
- **34a-22a** (M, open): the groundwork (the lens pass reads the plate's surface and true view;
  one file per lens type) and the Oobleck lens rebuilt on it, with `npm run lensreal`.
- **34a-22** (L, open): rebuild Physics Lens types 0 to 9 on the liquid. One file per type in
  `src/gpu/wgsl/lenses/`, one owner per file; `npm run lensreal -- --owed=<names>` lists the
  types still drawn by formula and the session that rebuilds one takes its name out and adds its
  by-hand lines. Sub-items: 34a-22-mica flakes that
  turn in the shear (Jeffery orbits) and glint; 34a-22-schlieren a knife edge on the gradient of
  the optical path; 34a-22-polymer stretched chains (a conformation field in the solver) seen by
  flow birefringence; 34a-22-nematics a director field between crossed polarisers;
  34a-22-opal Bragg colour from a cholesteric pitch; 34a-22-pilotwave walkers on the Faraday
  wave; 34a-22-oddviscosity the solver's own odd viscosity, shown; 34a-22-pearls oil drops as
  lenses; 34a-22-sonoluminescence a driven bubble that collapses and flashes.
- **34a-22b** (S, open): the Oobleck lens casts no shadow from one crest onto the next. At the
  lamp's 55 degrees and slopes under 0.3 none falls, but a lifted relief (Lens Detail past its
  middle) would cast them.
- **34a-22c** (S, open): real cornstarch goes matt where it jams under a blow. The lens's gloss
  is the same everywhere; it waits on 34a-22d.
- **34a-22d** (L, open): the fingers and holes of a shaken cornstarch pool (Merkt et al., 2004)
  come from shear thickening. The solver's liquid for this look thickens only by its viscosity
  dial, so the dish stands ordinary Faraday waves. Shortcut, stated: the look is honest waves in
  a thick liquid, not yet the persistent holes.
- **34a-22e** (M, open): `lensPlateUv` follows the plate's turn, zoom and centre, not the
  kaleidoscope, the dish spread or the camera lens; under those a rebuilt lens reads the wrong
  place. None of the seventeen looks uses them with a lens.
- **34a-22f** (S, open): the formula lenses read the fluid at the screen's place, so on a turned
  or zoomed plate their dye and flow are 36.7 texels off (measured above). Goes away as each is
  rebuilt.
- **34a-22g** (S, open): Classic with a rebuilt lens pays for the surface pass it did not pay
  before. Its cost on the Mac is unread; it waits on the lens timing check (19ak-a9b).
- **34a-22h** (S, open): the lamp's light on the pool is the on-axis formula for a disc. Off the
  axis of a lamp this large (radius 0.25 at 0.6) it errs by a few percent. Shortcut, stated.
- **34a-22i** (S, open): `lensreal` group 8 shakes the lab's base liquid at the look's shake and
  frequency, not the look's own thicker liquid. The look's own threshold is unread.
- **34a-22k** (S, open): three rules in this change have no line of their own in `lensreal`: a
  shader that finishes building after a later one was asked for is not installed (the order of
  two builds), the ring flag follows the drawn shader and not the asked one, and the frame's own
  hold of the surface (the lab line hands the surface by hand; `engine/frame/draw.ts` is read,
  not run). Each wants a harness that drives the frame with a slowed build.
- **34a-22j** (S, open): the "after" film of the seventeen looks on the MacBook Pro, beside the
  "before" films taken at e017c48 (native app, SDR, seed 5, 10 s, no sound).
