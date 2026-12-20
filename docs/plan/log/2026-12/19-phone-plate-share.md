# 19ak-67: Play's portrait plate back over 70% on the deploy's runner

Ships: none

The phone check's "Play, portrait: 70% or more of the screen is the plate with the tray up"
stayed red after #1799 (Measure · browser3 on the deploys of 615ac9f and f49cb48, reading 70%,
so between 69.5% and 70%). In a cloud session the same line read 70.15% (tray 390×190, hint
327.5×43, look pill 108×48): the deploy's Linux runner draws wider glyphs, which widen the
two-line hint and the look pill, and 0.15% is about 500 px², less than that difference.

Two gaps in the chrome, nothing the check asks for:
- the hint pill's padding py-1 → py-0.5 (43 → 39 px tall);
- the gap above the hands mt-2.5 → mt-2 (tray 190 → 188 px).

Measured (cloud, 390×844, the check's own URL): share 0.7015 → 0.7078. `npm run phone`
466/466 (portrait 71%, landscape 61%, iPad 81%, eight dyes 40 tall, hands 52, top targets 48);
`npm run layout` 102/102 (one earlier run lost its browser in the popped-window part, unrelated).

## Notes
- **19ak-67**: the plate floor now has about 0.8% of room on a cloud session. A tray or hint that
  grows by about 2,500 px² (one more 6 px row across the tray) takes it under 70% again on the
  runner; measure with the check's URL (`?debug&look=classic&dpr=0.35`), not `/?`.
