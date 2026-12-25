# 53-22b: the gear drop is built on the thin-gap flow, and `npm run geardrop` reads 6 of 6

Ships: 53-22b

The night's first try wrote Yu & Christov's crossed coil field into the plain plate's flow and read 4 of 6 (the entry `25-53-22b-geardrop-measured.md`): the plain plate is inertial, the apparatus is a Hele-Shaw cell. This PR builds the field where that entry said it belongs, in the solver's thin-gap ferrofluid flow, and takes `teeth,spin` out of the check's `--owed`. `scripts/geardrop.mjs`, its plate, its bars, its drop and its window are untouched.

**What the check reads now** (`npm run geardrop`, 192 cells, 240 steps, a cloud session's software WebGPU, on this branch with main merged in):

| Arm | N_Br, N_Ba | Wants | Read |
| --- | --- | --- | --- |
| A | 37, 1 | 6 to 8 teeth past 0.05; turns + | 6 teeth at step 40; 29.54° per 100 steps, swept 24.4° |
| B | 12.25, 1 | 3 to 5 teeth, fewer than A | 3 teeth at step 140 (4 from step 160) |
| C | 37, 0 | teeth; turning under 0.15 of A's | 6 teeth at step 40; 0.10 of A's |
| D | 37, −1 | teeth; −0.75 to −1.33 of A's | 6 teeth at step 40; −0.80 of A's |
| E | 37, 0.25 | 0.35 to 0.65 of A's | 0.54 of A's |
| F | 0, 0 | round, never past 0.03 | most 0.0103 |

Volume drift 0.000%. The same numbers to the digit before and after main was merged in.

**How it is built.** The field is the paper's, H = I/(2πr) e_θ + (H0/L) r e_r with M = χH, in the check's units (`GEAR_WGSL` in `src/gpu/wgsl/fluid/shared.ts`, the numbers laid by `src/gpu/fluid/gear.ts`). Four things took it from "grows teeth" to the bars, each measured on a probe that reads the same rim harmonics as the check:

1. **The field brings the thin gap on by itself.** `fluid.ts` now wants the thin-gap flow when a step carries a gear field on a live ferrofluid, so the check's plate (which never says `thinGap`) is solved as the cell it models. The lab awaits the thin gap's kernels for such a step as it does for `thinGap`.
2. **The forces are written at the drop's edge, drawn as a line.** The paper's forces act on a sharp interface: the Kelvin pressure jump and the normal traction χ(H·n)². Spread across the solver's soft shoulder (about 8 cells against a 14-cell wavelength at seven teeth) they favoured four and five teeth. A kernel (`gearEdge`) now finds the half level's true distance from the unblurred share and the force is laid in a band 2 cells wide about it. Arm A at step 40 went from leading 5 teeth to leading 6 at 0.054.
3. **The round drop's own pressure is taken out.** On a round drop the field's pressure is a constant, N_Br(1 + χ) + N_Ba, that the projection balances exactly, but it was large enough that the capillary force's cap clamped the sum and flattened the part that grows teeth. Subtracting it changes no flow and leaves the cap holding only what moves liquid.
4. **The share's grid filter is sixth order under a gear field, and the pull's direction is read from the smoothed share.** The fourth-order filter damped six and seven teeth more than five (amplitude at step 30 for 5, 6 and 7 teeth: 0.041, 0.037, 0.040 before; 0.053, 0.079, 0.071 after). The edge's own gradient carried a direction error from the laid bumps (mode 6 at step 50: 0.047 before, 0.058 after).

**The two dials.** Gear Teeth (`gearCoils`, 0 to 1) is the coil pair's current and Gear Turn (`gearWire`, −1 to 1) the wire's, with its sense. The Bond numbers go as the currents squared: Gear Teeth 0.29 is N_Br 12.6 (four teeth), a half is 37.5 (seven), 1 is 150; Gear Turn 0.16 is N_Ba 1. Both are 0 by default, where no stage of the field runs. They sit under Ferrofluid on the Design desk and the phone remote, can be learned by MIDI, pinned and set per plate, and are in `docs/guide.md`.

## Found
- **53-22e** (S, open): the nonlinear stage is not a standing gear. Every strong arm leads 6 at step 40 and then coarsens: A and E to 5, D to 3 or 4, C (no wire) to 2 by step 120, and the drop's middle drifts off the axis. The paper's drop settles to a turning gear of fixed count. Likely the grid's own drive of modes 4 and 8 and the unstable mode 1 (which the paper has too, slowly). Proof: an arm run to 1,000 steps whose leading count holds from the first read past 0.05.
- **53-22f** (S, open): two of line 4's ratios pass with little room on software WebGPU, −D/A 0.80 against a bar of 0.75 and C/A 0.10 against 0.15. The turning of a drop with no wire (C) comes with its count changing late, so the angle read follows a different mode than it began on. A reading on a real GPU is owed (`docs/plan/needs/53-22f-geardrop-gpu.md`).
- **53-22g** (XS, open): the sixth-order grid filter runs only under a gear field; the plain `phaseSeparate` exchange and the thin gap without a field keep the fourth-order one, and it costs one more tile stage a substep. Measure whether sixth order everywhere costs frames or changes the labyrinth's and the held drop's checks, then keep one.
- **53-22h** (S, open): the thin gap's capillary force caps the sum of a mostly hydrostatic force. The gear field got round it by subtracting its round-drop constant; any other body force a ferrofluid is given (a magnet's, gravity on a tilted plate) will meet the same clamp. The cap should bound what is left after the projection, not before.
- **53-22i** (XS, open): the field's axis is fixed at the plate's middle, where the check lays its drop. A drop poured elsewhere is pulled toward the rim by the radial field as the real one would be, which is true and not what a performer wants. A dial or a touch that moves the axis is the next piece.
- **53-22j** (XS, open): `npm run geardrop` now steps the thin-gap flow and its pressure solve on five arms, and takes 913 s alone on a cloud session where it took 6.2 minutes while every arm stayed round. Its minutes in `scripts/checks.json` are this PR's reading (15.2 x 1.65 = 25.1 on the slow tier, bound 30) and it has lab41 to itself; the live sound check moved to lab21 and Pour Sweep to lab32. A shorter run that reads the same bars (fewer steps past the last read each arm needs) would be a change to the check's inputs, so it is the owner's to allow.
- **53-22k** (XS, open): the phone remote shows the two sliders only while Ferrofluid is above 0, and has no Ferrofluid amount slider of its own, so a phone alone cannot start a gear drop on a look without ferrofluid.

## Notes
- **53-22b**: tried on the thin-gap route and measured not to work, so not to be tried again: the force laid across the soft shoulder by the capillary path (A leads 4); the edge form without the round drop's constant taken out (the cap clamps it); an edge band 1, 1.5 or 3 cells wide, or a weight of 1 across it (four-fold lock); the pull read at the nearest edge point (slower); the pull's direction from the raw share (A and D lead 5); the grid filter off (D passes, A marginal, the middle drifts and mode 1 grows) or at a sixth of its strength; the true-distance band on the smoothed share (slower at every count); Phase Sharp 0, four times the pressure cycles, and the share's relax, blur, compression and Cahn–Hilliard each off (no change).
- **53-22c**: still open. The edge read here does not cure a sharp disc's four-fold lock; it makes the check's soft drop lead the right count.
- **53-22d**: still open and still true: the check's laid drop is a paraboloid. This build reads the bars on it as laid.
