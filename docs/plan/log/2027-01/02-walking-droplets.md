# 34a-22-pilotwave: drops that walk on their own waves

Ships: 34a-22-pilotwave

Physics Lens 6 drew rings and dots by formula over the clock. It is now the experiment (Couder and
Fort; Moláček and Bush; Oza, Rosales and Bush, J. Fluid Mech. 737, 552, 2013): drops of silicone
oil bouncing on a shaken bath of the same oil. Each landing leaves a dent, the dent rings as a
standing wave, and the slope a drop meets at its next landing pushes it along.

**The motion.** The shaken dish was already solved (48f). While the lens is up over it the liquid is
20 cSt silicone oil, because on water the waves start at a tenth of the shaking that lifts a drop
off the surface, and 48 drops are stepped with the wave, 120 times a second: every landing goes
into the wave's spectrum, the slope is read under each drop's own width, and the landings drag at
the measured 0.17. No number in it was fitted. The drops and the wave now go with the dish when the
governor moves the grid, where before the pattern was lost.

**The picture.** Straight down through a half mirror, an amber, a rose and a blue lamp in a ring, each
slope showing the lamp it faces by Fresnel; dye is pigment in the bath; each drop is a clear ball
traced by Snell down to the surface under it and back. No clock, sound, noise or last frame.

**What it measured** (`npm run walkers`, in the lab; the reference works out every landing and sums the
standing waves one by one, with no grid and no averaging):
- At the published bath (80 a second, a drop of 0.4 mm) with the app's own constants: at 0.80 of the
  threshold a nudged drop stops, at 0.84 it walks, and it goes at 11.2 mm a second at 0.90 and 13.6 at
  0.94. Moláček and Bush measured about 13.8 and 14.2.
- At 32 a second and 0.90 of the threshold: 0.55, 1.08, 3.18, 10.33 mm a second each quarter second,
  against 0.54, 1.04, 3.05, 9.89. As shipped, with the wave's own cubic, 9.90 at the last.
- Two nine millimetres apart are drawn together by 0.75 and 0.73 mm, within 0.007 of the reference.
- The surface beside a drop is within 0.7 µm of the sum, of 21.
- At 0.55 of the threshold nobody walks.
- The light is within 0.0004 of full of the same light traced by hand, on a drop and beside it: level,
  tipped, turned, dyed, curved and with the dial up.
- After a grid move the wave and every drop are the same to the bit.
- With the lens off, a shaken dish asks for 6 passes and 423 dispatches with and without the drops in
  the build, and the surface, liquid and dye are equal to the bit. Switched off again it holds nothing.
- Twelve faults put back, each in a part that must go red: each does.

**The speed was wrong first.** The first build walked its drops from 0.76 of the threshold and had them
at 18.6 mm a second by 0.85, where 13.8 was measured at 0.90. Three things were missing: the wave's
tuning was worked out to first order only, where its own third harmonic moves it; a landing read and
wrote the wave at one instant, where the wave is also pumped and damped inside a bounce; and a dent was
laid fresh, where on average it is half a bounce old. Each is now in the kernels, and each is a fault a
part must catch.

**Two faults the check found in this change.** Two drops drawn together by their own dents sat a
fifth of their width into each other: the spring between them was a guess, and is now a drop's own
surface tension over its mass. And the slope was read four widths out, which on whole cells is
lopsided by a two-thousandth; it is read five out.

**A look fade showed the wrong lens.** A Physics Lens's strength travels in a fade and its kind switched
half-way, so a look with a lens, faded with one without, was seen through the first lens on the list for
half of it: 7840 of 19040 moments asked. Here it was worse than a wrong picture: the oil became water in
mid-shake. Where only one of the two looks has a lens on, its kind now holds all the way (`npm run desk`).

**Nothing added to what a cartridge is given.** The drops are handed to their own lens where the shaken
dish's waves are handed to every other (`ownField`), so a cartridge keeps its fifteen places.

**The two looks.** Quantum Walkers: 32 a second at 0.96 g, 0.82 of the oil's threshold; its drops go at
7 to 9 mm a second at the median. Magnetic Lattice's old shaking was water's (0.032 g), and oil lay flat
under it. Now it is one tone, 20 a second at 0.7 g, a twentieth past the threshold: a lattice stands and
the drops walk over it at 8 to 10 mm a second. A second tone pinned every drop (0.5 mm a second), so it
is gone. Both are bounded (85 and 230 µm at the most). Quantum Walkers' tune no longer bends the shaking's
pitch, which took the oil far off its threshold; the snare turns the liquid there instead.

**Shortcuts, stated**, under Found.

`docs/checks-map.md` was already 88 bytes over the 100 KB a file may have on `main`, so `npm run sizes`
was red before this row went in. The six rows about the Physics Lens moved word for word to
`docs/checks-map-lens.md`; the star in `grep docs/checks-map*.md` finds both.

## Found
- **34a-22-pilotwave** (L, open): Physics Lens 6 as walking drops on the real shaken dish (one of
  34a-22's sub-items, built here).
- **34a-22-pilotwave-a** (M, open): the bounce is averaged over its period, as the papers average it.
  The drop is drawn at rest height, its landing's phase is one number (sin 2a = 0.5) where it drifts
  with the shaking, and the film of air between two drops is a spring with no loss. Against every landing worked out, the averaging costs about
  a tenth of a drop's speed (8.6 mm a second for 9.9).
- **34a-22-pilotwave-b** (S, open): a drop is a lens, and a real one focuses a bright spot of lamp light
  on the pigment under it. The ball is traced for what the eye sees through it, not for that light.
- **34a-22-pilotwave-c** (S, open): a drop is drawn as a perfect ball; a real one of this size flattens by a
  few percent as it lands.
- **34a-22-pilotwave-d** (S, open): a walker turns back at a hard rim. A real bath has a shallow border that
  damps the wave, and the drop feels it from a wavelength away.
- **34a-22-pilotwave-e** (S, open): the drops' size follows the shaking's pitch at once, and a bath shaken
  too weakly to lift a drop keeps it at rest where a real one would sink in.
- **34a-22-pilotwave-f** (S, open): the liquid is water or oil by which lens is up, so turning the lens on
  by hand on a water look with a standing pattern drops that pattern, and turning it off on a hard shaken
  oil look leaves water shaken far past what it holds. A fade between looks keeps the oil all the way; a
  fade straight from one lens to another still changes over half-way.
- **34a-22-pilotwave-g** (S, open): with Second Tone on, the wave is tuned to first order only, so a drop
  on a two-tone dish goes too fast just below the threshold. No shipped look has both.

## Notes
- **34a-22**: `pilotwave` is out of `lensreal`'s `--owed`.
- **34a-22j**: Quantum Walkers and Magnetic Lattice join the looks to film again.
- **48f**: the standing wave is kept over a grid move (`keep` and `take`, `src/gpu/faraday.ts`).
