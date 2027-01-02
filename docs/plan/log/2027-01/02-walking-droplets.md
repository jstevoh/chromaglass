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

**What it measured** (`npm run walkers`, in the lab; the reference sums the standing waves one by one
with no grid):
- With the published bath (80 a second, a drop of 0.4 mm) and the app's own constants: at 0.70 of the
  threshold a nudged drop stops, at 0.76 it starts to walk (published: about 0.75), and from 0.80 to 0.85
  it goes at 14.7 and 18.6 mm a second (published: 5 to 20).
- At 32 a second and 0.85 of the threshold: 0.34, 0.63, 1.80, 5.84 mm a second each quarter second,
  against 0.34, 0.64, 1.84, 5.99. As shipped, with the wave's own cubic, 5.24.
- Two side by side are moved 0.25 and 0.24 mm by each other's waves, within 0.03 of the reference.
- The surface beside a drop is within 2.2 µm of the sum, of 57.
- The light is within 0.0004 of full of the same light traced by hand, on a drop and beside it: level,
  tipped, turned, dyed, curved and with the dial up.
- After a grid move the wave and every drop are the same to the bit.
- With the lens off, a shaken dish asks for 6 passes and 423 dispatches with and without the drops in
  the build, and the surface, liquid and dye are equal to the bit. Switched off again it holds nothing.
- Seven faults put back, one a part: each goes red.

**Two faults the check found in this change.** Two drops drawn together by their own dents sat a
fifth of their width into each other: the spring between them was a guess, and is now a drop's own
surface tension over its mass. And the slope was read four widths out, which on whole cells is
lopsided by a two-thousandth; it is read five out.

**The two looks.** Quantum Walkers: 32 a second at 0.96 g, 0.82 of the oil's threshold; its drops go at
9 to 10 mm a second at the median. Magnetic Lattice's old shaking was water's, and oil lay flat
under it: now 20 a second at 0.7 g with 30 at 1.1, just past the threshold, a lattice with drops
driven over it at 15 to 25 mm a second. Both are bounded (133 and 314 µm at the most).

**Shortcuts, stated**, under Found.

`docs/checks-map.md` was already 88 bytes over the 100 KB a file may have on `main`, so `npm run sizes`
was red before this row went in. The six rows about the Physics Lens moved word for word to
`docs/checks-map-lens.md`; the star in `grep docs/checks-map*.md` finds both.

## Found
- **34a-22-pilotwave** (L, open): Physics Lens 6 as walking drops on the real shaken dish (one of
  34a-22's sub-items, built here).
- **34a-22-pilotwave-a** (M, open): the bounce is averaged over its period, as the papers average it.
  The drop is drawn at rest height, its landing's phase is one number (sin 2a = 0.5) where it drifts
  with the shaking, and the film of air between two drops is a spring with no loss.
- **34a-22-pilotwave-b** (S, open): a drop is a lens, and a real one focuses a bright spot of lamp light
  on the pigment under it. The ball is traced for what the eye sees through it, not for that light.
- **34a-22-pilotwave-c** (S, open): a drop is drawn as a perfect ball; a real one of this size flattens by a
  few percent as it lands.
- **34a-22-pilotwave-d** (S, open): a walker turns back at a hard rim. A real bath has a shallow border that
  damps the wave, and the drop feels it from a wavelength away.
- **34a-22-pilotwave-e** (S, open): the drops' size follows the shaking's pitch at once, and a bath shaken
  too weakly to lift a drop keeps it at rest where a real one would sink in.
- **34a-22-pilotwave-f** (S, open): the liquid is water or oil by which lens is up, so turning to the lens on
  a water look with a standing pattern drops that pattern: oil takes ten times the shaking.

## Notes
- **34a-22**: `pilotwave` is out of `lensreal`'s `--owed`.
- **34a-22j**: Quantum Walkers and Magnetic Lattice join the looks to film again.
- **48f**: the standing wave is kept over a grid move (`keep` and `take`, `src/gpu/faraday.ts`).
