# Embers, the second night look: a fire under the dish
Ships: 62-2

The owner, for a dark room: "imagine a fireplace or candle. Let's add some low frequency lighting changes
that tracks the music" (2026-12-26). So the lamp under this dish is a fire, and the song is its fuel.

**Firelight** (0 to 2) takes the projector's bulb out and puts three small flames under the glass, a hearth
that leans to the bass and two smaller ones for the voice and the cymbals. Each is a blackbody, 1650 K as an
ember and 2200 K well fed, so a flame that sinks goes from orange to deep red by itself. How high it burns
is how hard the song plays beside that song's own usual, so a record cut at half the level feeds it as well.
**Flicker** (0 to 2) is the slow puff and waver of a flame, with next to nothing near ten a second.
**Black Water** (0 to 2) is black ink standing in the dish. A pour pushes it aside, and oil and air hold none.

No drum brightens the picture. A snare hit is a breath across the dish that wakes one ember where it lands,
and a kick lets the warm liquid rise. The
flames warm the liquid over them, so the light and the movement come from the same fire.

All three dials are 0 on every other look, and at 0 no line of them runs. They are on the desks, the phone's
remote, the patch bay and MIDI.

| | |
|---|---|
| the light into a chorus and out of it | two thirds of the way up in 1.9 s, down in 4.8 s |
| a chorus against its verse, a clear dish | 33.9% of white against 21.4% |
| most the whole picture moves in a thirtieth of a second, a clear dish | 1.99% (2.36% before the drum's puff and the flicker were cut) |
| the same song at half the level | lifts the fire 0.42 against 0.40 (0.52 before) |
| 30, 60 and 120 frames a second | within 0.22% of white |
| the picture after seven or eight seconds of loud music, mean level and share of the dish lit | 17% and 75% before the dish was put right, 8.4% and 39% as shipped |

**What put the dish right.** The first dish was a lit wash from edge to edge within five seconds. Three things
did it, found by taking one hand away at a time: a breath on both drums at the strength the bright looks use, Soap
Flow (at even 0.05 the colours ran into one sheet), and an ink that let the light through wherever a trace of
syrup had been stirred in (`INK_THIN` 2.6, now 1.4). The pours were not the cause, though they looked it.

## Found

- **62-2b** (S, open): the three flames stand in the frame and not on the plate, so a camera move slides the dish over
  them. True of a real camera over a real table, but a close shot can leave all three outside the picture.
- **62-2c** (S, open): the 2% limit on how far the whole picture may move is met with 0.01% to spare on a dish with nothing in
  it. The look itself is a third as bright, so it has room; Firelight at 2 on a clear dish does not.
- **62-2d** (S, shipped here, bug): the random pick thinned the moiré pack with every new look. The pack was weighed as two looks in all, set when
  there were about thirty others. Embers is the 61st, and the pack came up on 3.9% of picks, one in 26, where
  one in sixteen was meant (`panel` red under 4%). It is now a share of the pick (`PACK_SHARE`, `src/lib/lookPick.ts`), so the
  next look cannot thin it: 6.1% of 20,000 picks, and 56 of the 61 house looks still turn up in 200.

## Notes

- **62-3**: Night can ride Firelight's own law for the colour of a dimmed filament (`fireLamp.ts`).
- **62-2**: `lampcontrol.mjs` knows Black Water asks the dye decode for itself. The film on the show Mac is `docs/plan/needs/62-2-embers-film-mbp.md`.
