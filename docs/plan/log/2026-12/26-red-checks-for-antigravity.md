# Red checks for Antigravity: the film stock's curve, and the desk lines that were owed
Ships: 55-40, 55-10

**The stock's curve (52-10b, first half).** `npm run stockcurve` lays a ramp of greys, finishes it
with the Mono stock and compares the density it prints with Kodak's published curve for TRI-X 7266.
The check passes its four controls on `main` (15 lit patches over 3.44 decades; a stand-in print
made from the published curve reads back at rms 0.007 D, worst 0.014 D; a flat white or black frame
misses the bar at rms 0.81 and 0.86 D; the print is neutral in all three colours) and holds one owed line,
`curve`: today's Mono reads rms 0.918 D, worst 2.708 D, against a bar of 0.12 and 0.25.

**55-40.** `npm run layout` now measures the show group at 1280×800 on Perform and Sequence (mode
switch, Record, Blackout in that order on one row, 371 px of the 400), Save look beside the name in
the quiet style, Blackout in the same box on all three tabs with its red border while off, and the
panel browser's button beside the Edit tab. 115/115.

**55-10.** `npm run draftwall` now reads the strip over the preview: drawn, uncovered and above the
preview with a wall up in Preview, absent in Live and with no wall, the button itself sends the
draft, and the header's Wall dot is a status and not a button. 29/29.

**38h-16n, 16o, 16p** now name `npm run guidelight` on their rows, so a plan run reads them as
checked rather than parked.

## Notes

- **52-10b** the accumulation and supersampling half still has no check: today's picture samples
  nothing noisily on its way to the screen except the noise put there on purpose, so it needs a
  design first (`docs/plan/needs/52-10b-camera-rest-checks.md`).
- **53-19b** no lab check yet: the plate holds no fluorophore, and how it will is a choice that
  waits on 18l-1a (`docs/plan/needs/53-19-blacklight-plate.md`).
