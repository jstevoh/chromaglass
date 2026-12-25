# 52-8c: the back plate's clear oil casts its own caustics

Ships: 52-8c

One gap 52-8 left on the back plate (layer 1), in how it takes the lamp's traced light, and
one that was built, measured and not shipped (52-8d, under Notes).

**52-8c, the clear oil's own caustics.** The trace has always run for layer 1 (`wallLight1`),
but the display read it only inside the dye's block, behind `sharp1 && aB > 0.03`: a band's
dye was multiplied by the wall light where the back plate had cover, and nowhere else. A clear
oil drop on the back plate has no cover, so the lens it makes threw no light at all: at
Projector Focus 0.8 the wall under it was the flat lamp ground, where the front plate's clear
drop draws a bright cusp ring. Layer 0 does not do this; its wall light multiplies everything
the plate passes. Layer 1 now does the same: the band loop reads `wallLight1` once into
`wall1` whenever the wall is what is drawn (not Photo or Macro, and the look has derived
paths), and the places the back plate's light leaves the shader take it: the dye at the blend
(`fluid1.rgb * wall1`) and the lamp ground the plate filters (`filt1`). The `sharp1` gate on
the wall light is retired there: `sharp1` is a camera's depth of field, always true on the
wall, so it gated nothing, and the cover test was the real gate. The lines the regex checks
pin (`backfoam`'s ring block, `lampcontrol`'s lamp-ground block) are byte for byte as they
were.

**Not under the dark-field ring.** There the back plate is the next layer of liquid down in
the one beam (47b-11): only its bent light passes the stop, and the focus pass spreads that
light over the lamp's bar by the plate's depth and the head's rack. That box is the back
plate's whole defocus, and `npm run backfoam` holds the picture to it
(`deep = one + box(flat − one)`, no caustic term). The first build of this PR laid 52-8c's
wall light on the ring's back plate too and traced it at the rack plus the depth (52-8d as
written). Back foam then read 8 red where main reads 4: Foam Light's back plate at 45 mm
left the law by 0.316 where it stands at 0.029. So under the ring (`U.backRing`) layer 1
keeps main's lines exactly: `wall1` stays 1 and the dye takes `wallLight1` behind its old
gate. Foam Light and every other ring picture are the pictures main draws.

This is the real optics, no stand-in: the same mesh trace layer 0 uses, read by everything
the plate passes.

Measured (`npm run caustics`, lab 128, a clear oil drop, cloud SwiftShader; 11 lines before,
13 now, lines 1-11 print the same numbers before and after):

| line | before (main `c8f6924`) | after |
|---|---|---|
| 12, the back plate's clear oil under the bulb, Focus 0.8 vs 0.5, outside the front's own caustic | FAIL 0.00% moves, 0.00% off the fallback | ok 4.82% moves, 5.95% off the fallback, centred (0.496, 0.797) for (0.5, 0.8), ground green 249 |
| 13a, under the ring, racked Down 75 mm, outside the front's caustic (3.72% of the plate) | 0.00% | 0.00% (the picture is main's) |
| 13b, the same plates and rack under the bulb | FAIL 0.00% | ok 4.90%, centred (0.498, 0.798) for (0.5, 0.8) |

Main's shader (`c8f6924`) against the 13 lines passes 11: line 12 fails (0.00% of the plate
moves) and line 13 fails on its bulb half (0.00% where over 1% is asked). With 52-8c's wall
light let in under the ring (a mutant: `ringBack` forced false) line 13 fails, 3.45% of the
plate off the fallback where 0.00% is asked. The old law (`-- --first-order`) fails 8 of the
13.

`npm run backfoam` (35 minutes here) on this change, on today's main, reads 14 ok and 4
red. The four reds are the ones main carries without this change (47b-11h), with the same
numbers as a run of main earlier tonight: Light 0's racked picture is 0.01% at white;
Light 1's stopped-down pictures correlate 0.9784 at a median ratio of 0.347; its box fits
best at k 0.98 with an error of 0.204 at k 1 where 0.06 is asked; its Focus A swap reads
0.334 against 0.394 unracked and 0.359 both soft. Every law number in the 18 lines is the
same in the two runs. One thing moves and it is this change: in the two "nothing else
moves, to the byte" lines the third held picture (Foam Light under the bulb, two
projectors, B's Focus at 0.4) has a new fingerprint (Light 0 696934584 to 3701216911, luma
spread 22 to 25; Light 1 1705680553 to 4272906130, spread 11 to 17). That picture is a
back plate under the bulb with its own projector off the look's Focus, the case 52-8c is
about: main gave it no wall light and now it throws its lines. The same new fingerprint
came out of this change at the earlier base, so it is not main's drift. Those lines hold
the plate against its own control (the plate without 47b-11's ring path); both moved
together, so they stay ok, and the first two held pictures (one plate; two plates under
the bulb on one projector) are the same to the byte.

The new lines had one review (the check-skeptic agent) while line 13 still measured 52-8d;
it found four ways they could pass on nothing and all four were closed. The line that
replaced it keeps what the review asked for: the front's mask has a ceiling (its caustic
must cover between 1% and 10% of the plate) and counts 2+ levels, not any difference; the
drop's places are written down, (0.2, 0.5) on the front and (0.5, 0.8) on the back turned a
quarter, not read off the frame; and "the same picture traced or not", which an undrawn back
plate would also give, has its other side in the same line (the bulb, where over 1% must
move).

Engine only: no phone or desk file changes, no setting added. The phone draws the same plate
shader.

Check changes: `scripts/caustics.mjs` gains lines 12 and 13 (two `check` calls); no bar of
lines 1-11 moved. The run is longer on the cloud (72 s to 120 s: six renders for line 12,
eight for line 13), so its manifest entry is 2.2 minutes where it was 1.2 and moves from
`lab4` (16.8 min; 17.8 with it, a fifth of a minute under the 18 a part may hold) to `lab48`
(13.2 to 15.4 on today's main).

## Found
- **52-8g** (S, open): the lab loses its GPU device when a render asks for `cam.backPlate`
  without `layerCount: 2` in the settings (the back layer's textures are not bound). It
  should throw with a sentence naming the missing setting, not lose the device.

## Notes
- **52-8d**: measured and parked, not shipped. The ring at the rack plus `backDz` was built
  and measured (above): it breaks the back foam check's lens law, because the focus pass's
  box already is the ring's back plate out of focus, and a caustic trace at the same depth
  counts that defocus a second time. So the out-of-focus back plate under Dark Field stays
  the soft boxed glow it is. That is the project coordinator's call (2026-12-25) on the
  measurement, not the owner's verdict: nothing waits on it and the owner can reopen it.
  Reopened, it is a new piece of work, not this item as written: the trace replaces part of
  the box, the back foam law gains a caustic term whose bars are the owner's to set, and a
  before/after film of Foam Light with the lines on goes with it.
- **52-8**: out of the ring, the back plate's dye is lit a little differently than before.
  The wall light used to multiply each band's dye before the band was clamped and only where
  cover passed 0.03; it now multiplies the plate's whole contribution at the blend, as layer 0
  does. Thin dye (cover under 0.03) under a lens now brightens with the lens; in focus
  (`wallDzB` 0) `wallLight1` is exactly 1 and nothing changes (`nolight`, `focus`).
  The open PR for 52-4d files the back layer's half of the Physical tail as an item that
  "sits with 52-8c"; nothing here touches the Physical tail, so that item stays as it files it.
- **47b-11h**: the four reds it names are the four this PR's two runs of back foam read, on
  main and on the change alike; nothing here moves them.
- **47b-11**: "depth 1 against depth 0" is not a usable measure of the ring's caustics: the
  focus pass's blur alone moves 4.4% of the plate between them on main.
