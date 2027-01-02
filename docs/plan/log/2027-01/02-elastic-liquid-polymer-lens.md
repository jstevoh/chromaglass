# 34a-22-polymer: the Polymer lens is a real elastic liquid

Ships: 34a-22-polymer

Physics Lens 2 drew threads by formula along the flow's strain and made them flash with the beat.
Nothing in the liquid was elastic. It is now a liquid of long soap threads (a worm-like micelle
solution, CTAB and NaSal at 75 mM each, its modulus, relaxation time and stress-optical
coefficient as published) between crossed polarizers.

**The stress.** While the lens is up the solver carries the threads' stretch beside the plate on a
192 grid (Giesekus's model): the flow carries it, stretches it across the plate and through its
depth, and it forgets in 2.1 s, sooner the tauter it is. What it holds it pulls with: the speed the
stress asks for, against the glass, is laid over the flow in the one place such fields are
(`besideForce`), with its own spring answered implicitly so a hard stir cannot blow it up.

**The picture.** sin squared of pi times the lag over the wavelength, over the lamp's spectrum, for
a lag that is the stress difference times the depth times the stress-optical coefficient, twice
over (a mirror under the dish). Black at rest; grey, straw, purple, blue, green as it grows. It
reads no clock, sound, noise or last frame.

**What it measured** (`npm run polymerstress`, in the lab):
- Steady shear at 1, 10, 60 and 200 turns of the relaxation time: stretch difference 0.957, 7.637,
  22.33, 42.88 against 0.956, 7.638, 22.32, 42.76 in closed form.
- Let go from a stretch of 20, 3.609 left after 1.05 s (3.609).
- A stretched patch moves 0.15, 0.075 of the dish in half a second in a flow that carries it 0.15,
  0.075.
- The speed the stress asks for is within 0.8 percent of the same balance solved directly.
- A 30 cm/s stir leaves no cell with a stretch real threads could not have.
- The light is within 0.0031 of full light of the sum by hand, the same whichever way threads lie.
- With the lens off, a step asks for 4 passes and 240 dispatches with and without the feature in the
  build, and the liquid and dye are equal to the bit. Switched off again it holds nothing.
- Ferrofluid and oil hold no threads: a stirred drop is at rest inside, and the water beside it holds
  what it would hold alone.
- Along a drop's slanted edge the water is within 0.000 of its own colour up to the line. Read through
  the drop's rest, as the first build did, it was 0.23 off, a pale seam in steps of a cell.
- When the governor moves the grid, every thread is as taut after as before (worst 0.0 of 10.8). Left
  behind, as the first build did it, every thread started from rest: a dark picture for the two seconds
  the liquid takes to fill again.
- Nine faults put back, one a part: each goes red.

**The two looks** (`npm run polymerlook`, a real GPU, the app playing with no music). Polymer Whip at
the base's pace sat in the first pale colours; stirred at 0.03 it has 62 percent of its water in colour
and 1 percent of its middle past the colours. Velvet Whip's fine labyrinth round a magnet never
settled, and drove the liquid beside it at 10 mm a second for good: 34 percent of its middle was
grey. It now has no magnet, the widest stripes and a field just over where the maze starts: 62
percent in colour, 1 percent past it. It plays as broad black arms, not a fine maze.

Filmed in the native app, silent: Polymer Whip 3.6 ms of GPU a frame (4.6 before the rebuild), Velvet
Whip 6.2 (17.5). The thin straight lines in Polymer Whip are the dye's own edges between two swirls:
the lag is flat across them (1806, 1804, 1800 nm) while the dye steps.

**A fault the check found in this change.** Between polarizers some colours are purer than a screen
has, so one primary comes out a little under nothing, and the encoding takes a power of it, which is
not a number on some cards. They are now drawn at the screen's edge.

**Shortcuts, stated.** The five under Found: none is in the optics.

## Found
- **34a-22-polymer** (L, open): Physics Lens 2 as an elastic liquid, its stress carried by the solver and
  seen between crossed polarizers (one of 34a-22's sub-items, built here).
- **34a-22-polymer-b** (M, open): the wall drag stays the look's own viscosity. The threads' own
  viscosity, which falls by a hundred as they are sheared, sets only how fast they can pull.
- **34a-22-polymer-c** (M, open): one layer stands for the depth. The shear from glass to glass is
  the root mean square of the real profile, not the profile, so a jet along the mid-plane, where the
  liquid is least stretched, is not seen.
- **34a-22-polymer-d** (S, open): the stress is on a 192 grid, 1 mm a cell on a 200 mm dish, and
  threads thinner than that are averaged. Real elastic turbulence has finer ones.
- **34a-22-polymer-e** (S, open): past a stiffness of 16 the spring is answered slower than it is
  (`POLYMER_STIFF_MAX`), which holds the stir stable and softens the sharpest snap.
- **34a-22-polymer-f** (S, open): on the open dish (Thin Gap off) the stress is carried and shown
  but does not push; the push is the closed cell's balance.

- **34a-22-nematics-h** (S, open): the liquid crystal's own field is still left behind when the grid
  moves, as the elastic liquid's was; `keep` and `take` (`src/gpu/polymerPlate.ts`) are the pattern.
- **34a-22-polymer-g** (M, open): the labyrinth at a high field never settles. It splits and gathers
  for as long as it is watched, and its drive keeps the liquid beside it at about 10 mm a second,
  where a real labyrinth freezes in a steady field. Seen in Velvet Whip's first settings.

## Notes
- **34a-22**: `polymer` is out of `lensreal`'s `--owed`; eight lens types are still formula.
  A field that pushes the liquid (the nematic one next) goes in `besideForce` (`src/gpu/fluid/cover.ts`), one
  line a field.
- **34a-22j**: Polymer Whip and Velvet Whip join the looks to film again.
