# The stir's turb part out of its timeout, and the cellophane's number lines

Ships: none

**lab11 at its bound.** "Turbulence and the comet stir the dish without emptying it"
(`npm run rimstir -- --part=turb`, lab11) ran past its 20-minute timeout on ed31703, and
`npm run culprit` named #1721, the only merge between the last green and the first red. It was not
the cause: #1721 touched the plate shader (`platePolar.ts`, a branch taken only with cellophane
laid, and polar() returns first with no polariser) and the panels, while rimstir only steps the
solver and reads its fields, and draws no plate. The next deploy, 2d7735d, with #1721 in it, was
green in 17.5 minutes with every line's numbers the same. The part took 11.75 to 19.9 minutes on
the deploys around it: a shared runner's noise on a part at nine tenths of its bound.

The part built three labs and ran four times; in a cloud lab a stirred run takes 215 s and the
still one 105 s, 757 s in all. 1b's control (the carry laid open, OPEN_CARRY) is the only run in
its own lab and its bar reads no other run, so it is now `--part=carry`, its own entry in lab35
("The momentum carry laid open empties the stirred dish (control)", 5 minutes beside mixpace's
5.5). turb keeps lines 0 to 3 and 6a, and in the same cloud lab ran in 566 s against 757 s before (all six lines ok, the same numbers); carry ran in 215 s (90.82% kept, bar under 97%). On main that is about 12.5 of the 17.5 minutes. The timeout is unchanged.

**31p-3b numbers.** `npm run polar` section F3: dish, liquid and cellophane in series against
the three Jones matrices multiplied out (plane and quarter-wave, 1e-9), the shader's 27 weights
against them, the 27 table colours against the spectrum integrated wavelength by wavelength (0.02,
worst 0.005), no cellophane giving the two-retarder law, two layers along one axis as one of twice
the retardation, and two crossed layers black between crossed sheets.

## Found

- **50j-3c** (S, open): a culprit verdict on a check that sits near its bound can name an innocent
  merge, as #1721 was named here for a runner's noise. `npm run culprit` could say so when the
  check's time on the last green deploys was within a tenth of its timeout.
- **31p-3c** (S, open): series3Colour reads the table, so past POLAR_MAX_NM (3000 nm) its orders
  fade to grey by design, and dish, liquid and three layers of cellophane together can pass it
  (1400 + 700 + 1200 nm does). Decide whether Cellophane's table should run further.

## Notes

- **19ak-40** (its c, the stir): rimstir is now three parts (turb lab11, comet lab27, carry lab35).
- **31p-3b**: its check's pure-number half is done (`npm run polar` F3, above); the lab lines (cellophaneLayers 1 and 2, polarSeries3, the 0-byte lines) stay owed
  in docs/plan/needs/31p-3b-polar-check.md.
