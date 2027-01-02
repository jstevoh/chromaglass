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
- Six faults put back, one a part: each goes red.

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

## Notes
- **34a-22**: `polymer` is out of `lensreal`'s `--owed`; eight lens types are still formula.
  A field that pushes the liquid (the nematic one next) goes in `besideForce` (`src/gpu/fluid/cover.ts`), one
  line a field.
- **34a-22j**: Polymer Whip and Velvet Whip join the looks to film again.
