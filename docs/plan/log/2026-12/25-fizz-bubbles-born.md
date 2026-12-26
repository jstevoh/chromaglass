# Fizz: bubbles born from the liquid, that grow

Ships: 38h-21

The owner, 2026-12-25: bubbles "have the most distance to go". Every bubble on the plate was put there, by
a kick, the straw or a tap, and none grew except by swallowing another. **Fizz** charges the liquid with
carbon dioxide, as an effervescent tablet or soda water charges a real dish. The gas that does not fit
(Henry's law, less of it the warmer the liquid) swells as beads on scratches in the glass
(Jones, Evans and Galvin 1999), a bead that is big enough breaks loose as a bubble, and the bubble grows by diffusion from the
liquid round it (Epstein and Plesset 1950), which it empties. The gas is carried by the plate's own flow. New module
`src/lib/bubbleGas.ts`, stepped by `BubbleField` only while Fizz is up; `samplePlateWarmth` hands it
the lamp's warmth. The dial is in Liquid Texture, on the desks, MIDI, patches and the phone. 0 is the default and every
look's value, and draws the plate that was there.

One played minute at each dial, seed 7, `npm run bubblefizz`:

| Fizz | first bubble | born | most at once | plate under bubbles |
|---|---|---|---|---|
| 0.05 | 43.0 s | 29 | 28 | 0.0% |
| 0.25 | 8.1 s | 60 | 46 | 2.2% |
| 0.5 | 2.2 s | 121 | 67 | 21.2% |
| 0.75 | 0.8 s | 181 | 89 | 29.7% |
| 1 | 0.3 s | 248 | 110 | 37.6% (39.6% at the fullest) |

The top is set against a filmed 1969 dish: 38% of it under 119 bubbles, the widest 10 to 28% of the dish, the big ones 3 to 7
times the small. Fizz at 1 gives 38%, 110, 12% and 8.1 times (the 90th percentile of radius over the 10th). A first build stopped at 14% and read as a few dots. Going past
it took one change to the bubbles themselves: air that grew in place, or was swallowed, may now be wider than a sixth of the
plate; a hand or a kick still may not lay one that big.

The gas's books close to 7e-5 of what the bubbles took. The flow's own carrying was the leak in the first build: read at the
middles of the gas cells it made up to 4.4% of the gas from nothing on a stirred plate, and read on the walls between them, at most 0.28%.
A bubble takes from the liquid just the air it grows by (81.625 cells² taken, 81.626 in the bubble and the beads).

Growth follows the law's straight line of radius squared against time at 1.08 and 1.10 of its slope. In still liquid with one half 15 K
warmer, the first six seconds bear 46 bubbles on the warm half and 0 on the cool at 0.25, and 67 and 0 at 0.5.
At the top, or once the plate has been stirred for a minute, both halves fizz. A step costs 0.14 to 0.35 ms
in a cloud session.

Diffusion runs 2,500 to 200,000 times faster than nature's along the dial, as Bubble Melt's does: at nature's rate a bead takes
minutes to hours to grow. That is the dial's meaning, not a gap.

The fuller plate also showed an old fault: a saved plate forgot how far the film between two touching bubbles had drained, so a
plate put back merged its pairs late (67 bubbles where the first run had 66, from the first merge on). The films are saved now, so after an
Undo two touching bubbles merge as soon as they would have without it, which is sooner than before, with Fizz at 0 too.

What the dial does to the rest: a sixty-second run with Fizz at 0 found the same plate as main. Turned back to 0, the gas is
gone at once; the bubbles stay if Bubbles is up and are cleared if it is 0 too, as Bubbles does today. A drop, the hand and an evolving look now meet a
fizz bubble as they meet the look's own. A shipped look was already named "Fizz" (`src/presetsKinds.ts`): it is the Bubbles dial at full and keeps this one at 0.

## Found
- **38h-21** (L, this entry): *Bubbles are only ever put on the plate; none is born from the liquid and none grows by itself.*
- **38h-21a** (S, open): *Fizz's gas is fed evenly over the dish.* A real tablet or a pour charges one place and the flow spreads it.
  Feed it from a drop the hand lays (a tablet tool) or with the pour.
- **38h-21b** (S, open): *Every bead breaks loose at one size, 0.4 of a cell.* A real one leaves when its lift, or the flow's drag, beats
  the surface tension round its own scratch (Fritz), so sizes differ from scratch to scratch and with the flow.
- **38h-21c** (M, open): *The gas field is 32 cells across*, about 6 mm each, so the empty skin round one bubble is a formula and
  not resolved. Two bubbles nearer than a cell share gas they would really compete for.
- **38h-21d** (S, open): *The feed goes flat as bubbles cover the plate, by the dial.* That is the show's rule (the liquid must show
  between them), as is the cap of 24 to 110 fizz bubbles; a real dish froths over.
- **38h-21e** (S, open): *How oil's hold on carbon dioxide falls with warmth is an estimate* (1300 K in the van 't Hoff law; water's 2400 K is
  published). Find a measured value for a mineral oil.

## Notes
- **38h**: a born bubble that shrank to nothing inside a step put a NaN through the whole gas field in the first build; `growBubbles` passes it by and the check holds it.
