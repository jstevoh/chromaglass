# Night: any look, for a dark room
Ships: 62-3

The owner loves the bright looks and asked what suits "a dark club or living room at night" (2026-12-26). Two looks were
made for that room. This is for the other seventy: one dial, **Night** (0 to 2), that makes any look a night look and gives
the bright one back to the byte at 0.

It is two pieces of glass over the projector's lens. A grey one takes light, by thirds: a third is left on white at 1, a
ninth at 2, in steps that look even. An amber gel turns the look's own lamp toward a flame, 2200 K at 1 and an ember's
1650 K at 2, in even mireds, by Planck's law and the eye's curves. Half the gel's shift is put on the screen, because eyes in a
room lit only by this picture have already half adapted to it.

It belongs to the room and not to a look: it stays on from look to look, a Back leaves it, and neither the sound nor Evolve can
move it. It is on the Design and Perform desks, the phone and MIDI. The logo is under the glass too.

| | |
|---|---|
| light on white at 1 and at 2 | 33.3% and 11.1%, off the law by 4e-16 over 205 settings |
| the gel's green and blue for each part of red, 2200 K | 0.332 and 0.028, a blackbody's 0.332 and 0.028 |
| largest step of the dial | 2.6% of white |
| off, against a build without a word of it | the same bytes, 6 of 6 ways of drawing |
| on, against the law, about 4,000 shades | within 1 of 255 |
| mean light of the 55 looks that have a still, median | 11.2% of white, 4.3% at 1, 1.5% at 2 |
| the brightest of them (Tide Pool) | 67% of white, 23% at 1, 7.6% at 2 |
| of the 55, those at or under 10% of white | 24 as made, 47 at 1, all at 2 |

**What was tried first.** The item said a dimmed filament. A tungsten lamp run down to 2200 K keeps about a twentieth of its light and
not a third, and it would cool the liquid over it, so the dish would move less at night. A gel over the lens gives the colour and
leaves the dish as it is, which is what a projectionist does.

**Glow Ink and Embers are left alone.** They are lit by the black light and by the fire, not by the lamp the gel is over, so Night
fades out as UV Lamp or Firelight takes over.

## Found

- **62-3b** (S, open): the Mac's ray-drawn projector picture takes Night's grey and not its amber, since its finish has one number
  for the dimmer. It needs `nightGain`'s three in place of `dimmer * nightDim`.
- **62-3c** (S, open): the half shift is an assumption about how far eyes adapt in a dark room. It wants the owner's eyes on a wall
  at night.

- **62-3d** (S, open): Night fades out as UV Lamp or Firelight comes up, so a sound patched to either of those takes Night with it.
  Neither is on the ear in any shipped look.

- **19ak-100** (S, open): `docs/checks-map.md` is 31 bytes under the 100 KB a file may have, so the next row anybody adds fails `sizes`. It
  wants a split by area as a pure move. Two rows were shortened here to make room.

## Notes

- **62-4** to **62-6**: a look lit by the plain lamp gets Night with nothing done. One lit by a light of its own names it in `nightOn`
  (`src/lib/nightLamp.ts`), or it is turned amber twice.
