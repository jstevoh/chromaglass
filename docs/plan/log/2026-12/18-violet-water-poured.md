# 12-tv-loops-5w: Clock Glass's water ink is poured, and a hand's water drops differ in strength

Ships: 12-tv-loops-5w

With 5u and 5u-b the water stayed violet through a film instead of browning, and the owner
liked the colour but found the frames flat: "not a lot of contrast and variation", where the
brown ones had more. The brown had its variation from the bug itself (the slump pumping the
oil's colour into the water at every rim, unevenly). Without it the water was one smooth
Gaussian wash of a single ink (no diffusion to speak of, which is right for dye in water over a
show) and every water drop from a hand carried the same purple at the same strength, so nothing
in the water could ever differ from anything else in it but by the wash's slow fall to the rim.

A real clock-reaction dish is not inked that way: the ink goes in as pours, each a stream of a
different strength, and the dish's turn shears each into a curl. So the lay now pours it
(`clockGlassPours`, `inkAt` in `src/lib/clockGlassInk.ts`, beside `oilLay.ts`, which was past
40 KB): 12 spiral pours sheared by the dish's turn, each at its own log-normal strength over a
floor (`POUR_FLOOR` 0.35 of the wash everywhere, so no hole is left clear), and the whole
normalised to the even wash's total, so the dish holds as much ink as before and only where it
lies changes. 38w-17 took Classic's Gaussian pours out because they laid dark blotches, so the
lab checks the darkest cells (p95) against the even wash's. And Clock Glass's hand water drops now carry the water's
ink in turn at 2, 1 and 0 of the house strength (`CLOCK_GLASS_INKS`, `waterInk` in
`dropSplash.ts`, a counter in `seeds.dyedApart`): a strong drop, a plain one, a drop of clear
water, mean 1, so a hand adds as much ink as before. Oil drops and other looks are unchanged.

Measured in the lab (software WebGPU, the real solver, Clock Glass's lay, seed 11, 600 steps):
the water's absorbance p90/p10 2.80 -> 3.77, coefficient of variation 0.37 -> 0.51, darkest 5%
(p95) 1.23 -> 1.67, palest (p05) 0.39 -> 0.31. The plate holds 4.8% more water ink than the even
wash (the normalisation is on the bare plate; the bodies cover more of the even wash's outer ink
than of the pours, which lie inside the dish), median 0.67 -> 0.74.
`npm run owndye` 9/9 (5 new lines for the inks).

## Found

- Hand drops at 0 strength are clear water: physically a dilution, they now open pale holes in
  the ink where they land, which is the variation the owner asked for.

## Notes

- 12-tv-loops-5t-b (oils going black) is untouched; the before/after stills show it on both.
