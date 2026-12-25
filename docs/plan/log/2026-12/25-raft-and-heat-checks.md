# Two red checks: pressed air pockets, and heat opening a film

Ships: none

The checks 38g-2 and 25h-1 were waiting on, both red on main under `--owed`.

**Pressed pockets (`npm run bubbleraft`).** Two bubbles pressed together share one wall, and its curve
is set by the difference of their pressures: curvature 1/R_small − 1/R_big, so equal bubbles meet on
a straight line and a small one bulges into a big one. The plate draws the later bubble whole over
the earlier. The check lays pockets under films of different colours, so the colour of a pixel says
who owns it, and walks across the join. On main the wall is 32.1 px off between equals, 25.7 px off
between unequal ones and 8.6 px off round the middle of seven, against a bar of 2.5. A trial fix (not
in this PR) reads 0.6 px at worst and passes all ten lines. The reader is tried first on painted
pockets, right and wrong: the later circle whole, a straight chord between unequals, an equal-depth
split, and the overlap cut away to bare plate are each refused.

**Heat (`npm run heathole`).** Water's surface tension falls 1.64e-4 N/m for each kelvin, so a warm
spot is pulled open by the cooler surface round it, as a drop of soap opens one. On main heat pulls on
an oil rim and on nothing else. An even film of oil must lose more than half its middle in 0.5 s. A
film of soap stops where film + γT/SOAP_DROP is level: 0.5 thins to 0.226 over a 58 K spot, and 0.15
clears altogether. A trial fix reads 0.224, at worst 0.002 from the law across the spot (0.004 at Soap
Bursts 0.5). Four wrong ones are refused: 1.25 times too strong, not scaled by the dial, pulling
with the dial at 0 once alcohol is on the plate, and heat left out of the alcohol branch.

Both run in lab48, about a minute each. Nothing the plate draws or does has changed.

## Found
- **18f-5** (S, Claude, open): an even film of alcohol breaks an even film of oil into stripes one cell wide. On the thin gap
  (`thinGap` 1), Soap Bursts 0, Alcohol Bursts 1, an even 0.05 of alcohol over an even 0.5 of oil
  turns into a checkerboard of 0.9 and 0.09 within half a second, with 3.05 piled at the rim. Alcohol
  leaves at the dish's edge and the pull starts there. A pattern at the size of the grid's own cells is
  the solver's, not the liquid's. Seen in the lab at 64 and 128 cells, not yet looked for in the app.

A trap for the next lab check: laying a field over the whole square loses 21.5% on the first step,
because the dish is round. A check that counts a total steps once first.

## Notes
- **38g-2** the check for its walls is written and red (`facet`, `arc`, `raft`). `setBubbles` need not
  change for them: centre and radius are already on the GPU. Stretch, necks and the border's width
  still want a check, and those do need a wider `setBubbles`.
- **18f-2** has a red check now: `npm run heathole -- --owed=oil,soap`. The repository has no figure for
  water's own tension against temperature (`OIL_THERMAL_DSIGMA` is the oil's), so the fix adds
  1.64e-4 N/m/K. The check does not cover the cells of Bénard–Marangoni convection.
- **25h-1** its heat-cord line in `areacords` still waits on 18f-2.
