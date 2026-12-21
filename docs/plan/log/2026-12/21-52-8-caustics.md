# 52-8: caustics wherever they would be seen

Ships: 52-8, 51b-2

The wall's light was traced only at the look's Projector Focus. A head racked off the liquid by
its own knob (`projFocusA`/`projFocusB`, a focus dissolve) moves the lens, so the plane it images
moves with it, but the trace and the shadowgraph's Becke lines stayed at the look's Focus: at
Focus 0.5 a head racked 10 mm showed no caustics at all, where a real projector would show the
strongest. Now the plane the wall shows is `wallDz` (`src/gpu/caustic.ts`): the look's throw
plus the head's signed rack (`signedRackDz`, `src/lib/projectorFocus.ts`; Up is above the
liquid, downstream, Down below it), Boundary Contrast's gain on both. It packs as the uniforms
`wallDz` and `wallDzB` (B's head under two projectors, else A's); the trace runs layer 0 at A's
plane and layer 1 at B's, and the display compares the traced header against them, so the
first-order shadowgraph (`defocusShadow`, 51b-2) also takes the rack. Classic and Physical both
draw it, wherever a lens is off the liquid.

The owner's three calls (the 12-13 audit's stop), taken on judgement as asked:
- **Which looks:** every look, whenever a head is off the liquid; nothing is gated per preset.
- **Which light model:** both. Classic traces each layer's derived path, Physical the real
  surface (52-4d); only Photo, Macro and a look with no derived paths skip it, as before.
- **How far brightness and contrast push:** no cap beyond what the optics give: energy is
  conserved by the mesh, the projector's NA (0.25) bounds the throw's angles, and the lamp's
  disc (half-angle 0.02) blurs the focus. The disc takes only the look's Focus part of the
  throw: the rack's own blur is the focus pass's pupil, and taking it twice would double it.

Measured (`npm run caustics`, lab 128, dye under two drops, Focus 0.5): line 11, new, before
FAIL "Up traced false (0.00% off the fallback), Down traced false (0.00% off Up)"; after ok
"Up traced true (4.22% off the fallback), Down traced true (10.48% off Up)". Lines 1-10 print
the same numbers before and after (10/11 -> 11/11). focus 14/14, nolight 16/16, camrelief 7/7,
projectors 10/10, wgsl 362 ok, checkguard ok. Engine only: no phone or desk file changes.

## Found
- **52-8b** (S, open): the finer mesh on the strongest tier. The trace's mesh is one quad a
  path cell; the top tier could afford two, sharper cusps where the rack throws the light far.
  Wants a real-GPU timing on the MacBook Pro before it is turned on (the trace already costs a
  ray pass per layer, 31s-2d).
- **52-8c** (S, open): the clear oil's own caustics on layer 1. Its wall light (`wallLight1`)
  is gated by `sharp1` and layer1.ts's lines that read it are pinned by a regex check; it draws
  the first-order lines only. Trace it as layer 0 is, then retire the gate.
- **52-8d** (S, open): the back plate's ring (`backRing`) should sit at the rack plus its own
  depth (`backDz`); it reads the look's Focus alone.
- **52-8e** (S, open): `npm run surface` line (f) is red on main (394b352, "moved -0.258 px
  against 0.288"), the same with and without this change; find the merge behind it with
  `npm run culprit -- --check surface`.

## Notes
- **31s-2c**: half done. Under two projectors B's layer now traces at B's own plane
  (`wallDzB`); a projector source drawn again with its own Focus (`drawSource`) still reads
  the main uniforms' header and falls back when its look Focus differs.
- **31s-4**: caustics now appear on every look whenever a head is racked; the retune on Mac
  films should rack a head too, not only move the look's Focus.
