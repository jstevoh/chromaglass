# 34a-22-sonoluminescence: Star in a Jar is real bubbles in a real sound

Ships: 34a-22-sonoluminescence

Physics Lens 9 drew branching trees and rings by formula and made them flash with the beat. There was
no sound in the liquid and no bubble. It is now a dish of cold water on a sounder that pushes it
26,500 times a second, and the bubbles that sound makes, moves and lights.

**The sound.** While the lens is up the solver carries a pressure wave beside the plate on a 96 grid.
It stands between the sounder under the middle and the rim, slows over a thinner liquid, bends at a
drop of oil, and is eaten by the bubbles in it, which is what stops it growing without end
(Louisnard, Ultrason. Sonochem. 19, 56 and 66, 2012).

**A bubble.** One argon bubble was solved over a whole cycle with the Keller-Miksis equation at each
drive, by five thousand pascals, and what came out is a table (`scripts/sonobubble.mjs`,
`src/lib/sono.ts`): how hard the sound pushes it, how it pulls on another, how much sound it eats
and how bright it flashes. Up to 2,000 of them are followed. They start where the sound passes an atmosphere, drift up the sound
while it is mild and down it past about 1.6 atmospheres, pull on each other, merge, and drag the
liquid along.

**The light.** Each flash is laid where its bubble went and kept a third of a second, as an eye keeps
it. What does not leave straight through the glass runs loose in the liquid and the dye takes its own
colours out of it, so a bubble under red dye glows red. That answers the brief's question: the light is
made in the liquid's own solver, and only the last step, from the liquid to the eye, is in the lens. It does
not light the plate's own picture (34a-22-sonoluminescence-d). The lens reads no clock, sound, noise or last frame.

**The look.** Lens Detail is how hard the sounder pushes, and Star in a Jar now has a cord from the
kick to it, which is the only way the music reaches the lens. Its shaker and the bass cord on it are
gone: the sounder is what shakes this dish. Over a loop of kicks at two a second, in the lab, the
bubbles' whole light rises by about a fifth at a kick from a rest of 0.3 and by about a tenth from
0.35 with a slower cord; the look rests at 0.4 and lets go in 0.12 s.

**What it measured** (`npm run sonofield`, in the lab, twelve parts):
- Rows of the bubble's table solved again: within 0.5 percent.
- The standing sound against the wave equation solved directly: 4.4 percent off in a level dish, 4.3
  in a domed one, 6.2 round a ring of oil (the controls are 38 and 25 percent away).
- Strewn with bubbles, the dish keeps 0.48 of its sound, 7.3 percent from the direct solve.
- A bubble's drift at nine places: within 0.3 to 5.4 percent at eight and 12 at the ninth.
- Two bubbles draw together at 0.306, 0.104, 0.0375, 0.0069 m/s from 1.5, 3, 5 and 8 mm (0.297,
  0.100, 0.0369, 0.0068 by the law).
- All a bubble's light lands on the picture: 0.0465 of 0.0473 at rest, 0.0469 flying 12 mm in a step.
- The loose light under a dye: 0.419, 0.250, 0.150 of each primary (0.420, 0.250, 0.150).
- The lens by hand: worst 0.0004 of full light.
- The liquid is pushed on the closed dish, not on the open one, and not without the lens.
- The same show twice is the same show. A grid move keeps 224 of 224 bubbles, their sound and light.
- With the lens off a step asks for 4 passes and 240 dispatches with and without the feature in the
  build, and the liquid and dye are equal to the bit. On, it is 16 passes and 528 dispatches.
- A person's own cartridge drawn after the lens: its noise is back, 0 off (0.894 off with the places kept).
- Twelve faults put back, one a part: each goes red.

**A fault the check found in this change.** The flash's brightness runs through a tanh whose argument
passed what the chip can hold, and came back as not a number. It is now held to plus or minus six.

**Where its two fields stand.** A shader may read sixteen textures on many a machine, and a person's own
cartridge needs the free places for its passes and pictures (34a-31, 34a-33). So the bubbles' light and
its glow take none: a built-in lens names its own fields in `ownPlaces`, and while that lens is the one
drawn they stand where the last frame and the noise do, which a rebuilt lens never reads.

**Shortcuts for speed, stated.** The ones under Found, b to k. The largest is b: a real bubble crosses the
dish too fast to follow, so their clock is slowed eight times.

**The checks map** passed 100 KB again (it was 102,488 bytes on main already), so its lens and
cartridge rows moved, unchanged, to `docs/checks-map-lens.md`: 102,488 bytes to 90,678 and 13,355.

## Found
- **34a-22-sonoluminescence** (L, open): Physics Lens 9 as a sounder's sound and the bubbles that shine
  in it (one of 34a-22's sub-items, built here).
- **34a-22-sonoluminescence-b** (M, open): the bubbles' clock is slowed eight times, so that a bubble is
  seen to travel, and no bubble moves faster than 3 m/s.
- **34a-22-sonoluminescence-c** (M, open): one followed bubble stands for 80 in the sound it eats and
  the liquid it drags. Real swarms hold thousands to the square centimetre.
- **34a-22-sonoluminescence-d** (M, open): the bubbles' light is drawn by the lens and does not light
  the plate's own picture under it. It belongs in the plate as a light inside the liquid, like the
  glow plate's.
- **34a-22-sonoluminescence-e** (S, open): the sound runs one cycle for every 1/60 s where the real
  one runs 442, so it settles in about 0.2 s, where a real dish settles in a few thousandths.
- **34a-22-sonoluminescence-f** (S, open): no chemistry. In real water the heat makes radicals, which
  eat the argon bubble's other gases, and with luminol the whole cloud glows blue.
- **34a-22-sonoluminescence-g** (S, open): the sound does not see the plate's own air bubbles or its
  ferrofluid. A large air bubble would throw a shadow in it.
- **34a-22-sonoluminescence-h** (S, open): the bubbles' drag moves the liquid by at most 2 cm/s.
- **34a-22-sonoluminescence-i** (S, open): dye takes its colours out of the bubbles' light as three
  primaries, not over a spectrum, and no dye fluoresces under their blue and violet, as fluorescein
  would.
- **34a-22-sonoluminescence-j** (S, open): the bubble's table is read straight between rows 5 kPa apart.
- **34a-22-sonoluminescence-k** (S, open): in clear liquid the loose light comes out 3 percent short,
  which is how far its eight sweeps are from settled.
- **34a-22-sonoluminescence-l** (S, open): when a grid move also changes the size of the picture the
  bubbles are drawn into (under a 384 grid against 384 and up), the third of a second of light the eye
  keeps starts dark. The bubbles are kept.

## Notes
- **34a-22**: `sonoluminescence` is out of `lensreal`'s `--owed`; six lens types
  are still formula (mica, schlieren, opal, pilot wave, odd viscosity, pearls).
- **34a-22j**: Star in a Jar joins the looks to film again.
- **34a-22-polymer**: `npm run cartridgepasses` is red on main in one line, "one group of fifteen places":
  the polymer's field made it sixteen, and this lens adds none. The thread that gives a cartridge its own
  picture is taking that place back; the line is right again when it does, so it is left alone here.
