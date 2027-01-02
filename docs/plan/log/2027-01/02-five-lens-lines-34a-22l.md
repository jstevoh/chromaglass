# 34a-22l: five lenses get their law and the lines that hold them to it

Ships: 34a-22l

Schlieren, mica, pearls, odd viscosity and opal (lens types 1, 0, 8, 7 and 5) need nothing the
solver does not already have: its surface, its flow and its dye. So each can be rebuilt in its
own file, by a session that only has to get the optics right, once two things exist: the law it
is to be built by, and a check that is red until the lens obeys it. This is those two things. No
lens changes on screen here: all five still draw by formula, and their lines are owed by name.

**The laws** are at the top of each file in `src/gpu/wgsl/lenses/`, with their constants:
- Schlieren: a knife edge cuts the light by how far the liquid bends a ray (the gradient of the
  optical path), so a level dish is even grey.
- Mica: flakes turned by the flow (Jeffery's equation), lined up as far as the stretch beats the
  flakes' forgetting, each a mirror for one lamp. The first brief had the flakes at 45 degrees in
  plain shear; that leaves the liquid's own spin out, and the flake really ends with its face in
  the stream's own sheets.
- Pearls: a cap of oil is a small lens, and the light it gathers on the picture under it is one
  over how far it spreads a patch.
- Odd viscosity: the spin of the liquid turns polarised light (Barnett, then Faraday), so one
  hand of turning is bright and the other dark. It reads the flow and not the dial.
- Opal: a cholesteric's colour by Bragg's law. **What stands for the pitch is the dye**, taken as
  a chiral dopant, which tightens the helix in step with how much there is. Heat was the other
  choice and is as real, but on the plate it is a kelvin or two and gone in seconds, and Black
  Opal has no heater: the whole dish would be one colour.

What they share is written once in `src/gpu/wgsl/lensSurface.ts`.

**What it measured** (`npm run lensreal`, groups 9 and 10, in the lab, 256 cells):
- Each law is worked again in plain arithmetic (`scripts/lensbyhand.mjs`) on plates laid to order
  (`scripts/lab-lay.ts`: level, tilted, a cap of oil, a stir, a stretch, dye, turned and zoomed,
  on Physical), and compared texel by texel. Five throwaway lenses built from the laws pass all
  73 lines; the formula each would replace misses every line it is a control for.
- The lines were tried on 56 faults, one at a time in a built lens (a sign turned over, a term left
  out, the plate's turn forgotten, the wrong power, a dimmer where none belongs).
  Every one turns a line of its own lens red. Three in pearls did not at first: two because dye
  laid with a hard edge left the plate flat where the lens looked, so the dye is laid soft now,
  and one because what it left out is under one part in a thousand, so it left the law.
- A review then asked what a wrong lens could still pass, and found six ways: reading the plate
  at the screen's place and not its own, painting between the five sampled texels, resting on
  dials its law does not set, reading a field the law does not name, drawing off the dish, and a
  texel that is not a number. Each has its line now: the plates vary in flow and dye as well as
  height, an even plate is compared at every texel of the picture, and 25 of the 56 faults are
  these. One bar is stated apart: in plain shear a flake only just stops, and its angle goes as
  the square root of what is left, so the half floats of the velocity are worth up to 0.052 of
  light in the worst texel. Those two lines keep 0.003 at the five texels and 0.06 elsewhere.
- The flow reaches the picture: one press on a still dish is grey at odd viscosity 0 (0.0000 off),
  +0.1338 at 0.85 and -0.1338 at -0.85.
- A still plate is a still picture for all five, on a lit and dyed plate. The first version of
  that line was green on a black plate; now 65,503 of 65,536 texels differ from the bare plate.

**Shortcuts, stated.** The bend of a ray is first order (2% from Snell's law at a slope of a
quarter), and the wall of an air bubble is not in it. Mica and pearls have one each, below.

## Found

- **34a-22l** (M) The laws and the red lines for the five lenses that only read what the solver has
  (schlieren, mica, pearls, odd viscosity, opal), before anyone builds one. Shipped here.
- **34a-22m** Mica's flakes answer the flow of this moment and lean evenly through the depth.
  Real ones carry the history of the path they came by (Goto and Kida 2011) and are laid flat at
  the glass by the shear there. Needs an orientation field carried with the liquid.
- **34a-22n** Pearls past their focus: several rays land on one place and only one is counted, so
  the bright folded edge of a strong drop is missing, and so is the lamp's own glint on the cap.
- **34a-22o** Opal's pitch by heat as well as by dye, for looks that have a heater.
- **34a-22p** Each lens's default gain is a place to start, not a tuned look: at the standing
  waves of a shaken dish (slope 0.118 rms) schlieren's 40 saturates, and a press of 0.004 turns
  odd viscosity's light past a right angle, where 0.001 already gives 0.87. The build tunes them
  on the looks that use them.

## Notes

- **34a-22** Lens types 0, 1, 5, 7 and 8 have their law and their lines; each is one file to
  build. Types 2, 4, 6 and 9 need a field first.
