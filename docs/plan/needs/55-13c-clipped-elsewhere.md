# 55-13c: labels outside 55-13's targets that are cut on main
Need: owner
Item: 55-13c
Waits: the owner's call on whether these cuts are fixed before the launch show or after it (the launch focus works only its launch set); then a UI fix for the labels `npm run readable` reports under "other labels cut (not failed; 55-13c)"; once they are whole, fold the report into the failing `cut` line
Added: 2026-12-19

55-13b's line fails on a cut bottle name, dial or panel title (55-13's targets).
Its first full run on main also found real cuts elsewhere, which it prints as a
note and does not fail on, so main is not red on another item's work:

1. **Settings sheet label column** (desk 1440x900): one long label per section
   is truncated in the 78-96 px label column: "Spin From Music", "Evaporation
   Rate", "Soap Breakdown", "Magnet Strength", "Liesegang Rings", "Turbulence
   Scale", "Turbulence Detail", "Dye Index Boost", "Layer Scale Variety",
   "Background Loop", "Light Through Dye", "Moiré Spin (rpm)", "Moiré Gap (mm)",
   "Chromatic Aberration", "Center Gravity (Concave)".
2. **Patch bay envelope rows** (Settings > patches): "Envelope 1/2 Attack" and
   "Envelope 1/2 Decay" (107x20 in 80x20, 106x20 in 73x20).
3. **Phone pads** (play sheet): `Splatter` 47>39, `Alcohol` 45>39, `Ferrofluid` 56>39
   (also in the 55-13 log).
4. **Phone DAW line** (More sheet): `phone-daw-status` "Audio, transport and 32
   slots from Logic" 280x20 in 259x20, in every More view.

When these are fixed, move their kinds into `TARGET` in `scripts/readable.mjs`
(or fail `clipped` outright) so they stay whole.
