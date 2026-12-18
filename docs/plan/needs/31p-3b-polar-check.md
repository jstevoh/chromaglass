# 31p-3b: add cellophane series and cancellation lines to scripts/polar.mjs
Need: check
Item: 31p-3b
Waits: check line owed: scripts/polar.mjs's lab lines (part B to E) for cellophaneLayers 1 and 2, polarSeries3 against series3Colour, and the 0-byte lines (31p-3b)
Added: 2026-12-18

Add to `scripts/polar.mjs`:
1. Done 2026-12-18 (section F3 of `npm run polar`, 7 lines): pure-number checks for `series3Transmission` / `seriesNTransmission` against 3-retarder Jones matrices (plane and quarter-wave), `series3Weights` against `series3Transmission`, `series3Colour` against `series3Spectral`, two layers of `CELLOPHANE_NM` at the same axis equalling one layer of `2 * CELLOPHANE_NM`, and two crossed layers of equal retardation cancelling to dark between crossed polarizers.
2. Lab shader checks for `cellophaneLayers = 1` and `2` matching `polarColour(N * CELLOPHANE_NM, ...)`, dish + cellophane addition along the same axis and cancellation when crossed, 3-retarder series (`polarSeries3`) with dish + flow + cellophane against `series3Colour`, `cellophaneLayers = 0` leaving `cellophaneAngle` changing 0 bytes, and `polariser = 0` leaving `cellophaneLayers` changing 0 bytes.
