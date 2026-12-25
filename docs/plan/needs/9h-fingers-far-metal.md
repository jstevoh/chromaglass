# 9h: `npm run fingers`' far control on its new bar, read once on Metal

Need: mac
Mac: any
Item: 9h
Run: FINGERS_ONLY=far npm run fingers
Waits: a run of `npm run fingers` on a real GPU after the far control's width bars moved to 0.25 to 0.75 of the wavelength.
Added: 2026-12-25

The far control's bars moved on the owner's answer of 2026-12-25 (`scripts/fingers.mjs`, `farWavelength`). The new band was worked out in node (wavelength 0.04168 of the plate at field 1, band 0.0104 to 0.0313) and held against the readings Metal gave earlier that day: the walls' 0.0180 over 21.0% passes, main's 0.0324 fails. The check itself has not been run on a GPU since the move: the cloud's software GPU takes over an hour on the far case, and the Mac was not answering.

Expected from the run: the control line prints a width near 0.0180, 0.43 of the 0.0417 wavelength, and passes; the far line passes at a ratio near 0.85. The whole check is still expected red on line 1 (`docs/plan/needs/9h-fingers-bars.md`).
