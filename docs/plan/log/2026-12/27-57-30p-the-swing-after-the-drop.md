# The rock swings most where the beat lands
Ships: 57-30p

On film the pool's swing was smallest in the seconds after a big drop: 10% from side to side on Lava Pop, 3% on
Aurora Borealis, 1% on Jellyfish Bloom, against 38, 13 and 11% at each one's strongest. `rockbeat` passed, because
it read how far the pool leans. A pool thrown to one side that lies there leans far and does not swing.

The check first: over two bars, how far the pool goes from one side to the other, the two bars from each drop
against the most of any other two. On the code as it was, 34 of the 35 looks with Rock Depth fell short on one
made song and 29 on the other.

The cause was the hand, not the glass. A drop was one tip, a third higher than any other, then level. Thick liquid
runs toward the low side for as long as there is one, so it goes by the tilt times how long it is held. A verse's
tip back and its next lean go the same way, so two strokes carry the pool across; one throw is less than that, and
with nothing to bring it back the pool stayed where it was thrown.

Now a drop is a throw there and back, and the hand rocks as wide as the throw for a bar, down to the steady lean by
1.4 (`dropSwell`, src/lib/rockStyles.ts). A sway and a swirl have no tip back and are the return themselves, so
their throw is laid where they carry it on (`throwRound`).

| the drop's two bars against the verse's best, the weaker drop of two songs | before | now |
|---|---|---|
| every look with Rock Depth, the least of them | 0.81 | 1.13 |
| Lava Pop | 0.89 | 1.25 |
| Aurora Borealis | 0.88 | 1.15 |
| Jellyfish Bloom | 0.89 | 1.15 |
| a rock, any build length, any beat of the bar | 0.96 | 1.27 |
| a swirl, the same | 1.10 | 1.34 |
| a sway, the same | 0.62 | 0.88 |

Bass Drop and Red Cabbage slide their whole picture with the rock, so they keep the one throw and are let go, as
they were to the last digit (0.69 / 0.23 / 0.97 and 0.31 / 0.10 / 0.78% of the width a frame). No other look's
picture moves at all. The phone and the Mac run the same engine and get it with no code of their own.

Tried and dropped: a wide rock for three bars and a half made the steady passage as big as the drop; a sway given
a tip back fought its own next lean (0.7 to 0.84); a wider rock (1.6) beat the throw itself.

Film before and after on the owner's MacBook Pro is in `docs/plan/needs/57-30p-swing-after-the-drop-film.md`.

## Found
- **57-30q** (S, new): a sway on thick liquid is still a little short (0.88 of the verse's best) when the drop is
  heard two beats after it lands, which is what happens where the build kept its kick. Half the two bars are gone by
  then and a sway needs both. Hearing the drop sooner is the cure (57-33's ear knows where the one is), not a
  bigger throw.
- **57-30r** (S, new): Oil & Water's pool touches the glass's stop for three frames when the band comes in on the
  second made song (lean 0.95), before this change and after it. `rockbeat` section 9 reads the stop on the first
  song only. Read both, then turn its Rock Depth down a little if it shows.
