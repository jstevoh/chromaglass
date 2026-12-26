# Bubble Glow and Bubble Tint on a real GPU: what the film says

Ships: none

The owner's verdict was that the bubbles are too distracting. Two dials answer it by the optics:
Bubble Glow (38h-16ap) focuses the projector's lens past the bubbles, and Bubble Tint (38h-16bk)
lets the lamp cross the film of dyed liquid a pressed bubble leaves on the glass. Both had been
read only in the lab. They have now been filmed on a real GPU (the Mac, at d460966), after the
fix for Glow's black plate (38h-16bn): Classic, a crowd of bubbles, a 768 plate.

How far the bubbles stand out from the liquid just outside them, as the rms step in lightness
(L*, lower is quieter):

| Dials | Zoom 1 | The ten biggest, zoom 1 | Regular 2x |
|---|---|---|---|
| both at 0, as now | 32.3 | 39.4 | 34.3 |
| Glow 0.5 | 23.9 | 28.7 | 34.3 |
| Tint 0.7 | 28.6 | 27.9 | 30.6 |
| Glow 0.5, Tint 0.7 | 22.3 | 20.3 | 30.6 |
| Tint 0.35 (a still) | 29.3 | 30.2 | not taken |
| Glow 1 (a still) | 20.8 | 20.9 | not taken |

The two together are the quietest of the four filmed: 31% less over all the bubbles and 48% less
on the ten biggest at zoom 1, 11% less at Regular 2x. Tint takes the white out of the middles and
leaves the black rims; Glow softens the rims and leaves the middles white. Neither does the
other's work. Glow 1 is about as quiet alone, but past 0.5 the lens is opened wider than a real
projector's.

Glow does nothing at Regular 2x, and the code says why. It is the focus of the projector's lens,
and past `dropCam` (`src/gpu/wgsl/plate/layer0.ts`) the plate is drawn through the closeup's own
camera. Both of its halves, the light inside the bubble and the light round it, are gated by the
same number (`src/gpu/wgsl/plate/bubblesDrops.ts`), so nothing is half drawn: the closeup has no
such dial.

Cost at zoom 1, three rounds each: every setting held 16.7 ms a frame; the plate pass took 1.6 ms
with both at 0 and 1.4 ms with both up, and Glow adds a pass of its own of about 0.5 ms.
reelreader found brightness, contrast, colour and motion of the whole picture held.

What this does not say: the filmed plate held many more bubbles than a look now lays by itself
(33q-6), and those are mostly balls, which have no bare middle for Tint to colour. So the gain is
for air put down by hand and for Bubbles turned up. Whether the dials open above 0 is the
owner's (`docs/plan/needs/38h-16bk-bubble-defaults-owner.md`).

## Found

- **38h-16br** (S, open): Bubble Glow does nothing in the closeup. The real thing there is the camera's own depth of field on a bubble's rim, so it belongs with the camera lens's focus (38q-2), not with the projector's dial.
- **38h-16bs** (S, open): Bubble Glow's own light pass, about 0.5 ms, is left out of the app's GPU total, so the reading is short by that much whenever the dial is up.
- **38h-16bt** (S, open): Regular 2x fell to 40 to 60 frames a second in some rounds of every setting filmed, both dials at 0 included. Not these dials; the cause is not known.
- **38h-16bu** (S, open): a bright pink crescent stands beside the big bubble in the closeup in every take, both dials at 0 included. Not explained.

## Notes

- **38h-16ap**: filmed and timed on the Mac; its needs file is answered and gone. 0.5 takes 26% off how far bubbles stand out at zoom 1, nothing at Regular 2x.
- **38h-16bk**: filmed and timed on the Mac, alone and with Glow; its needs file is answered and gone. The defaults wait on the owner.
