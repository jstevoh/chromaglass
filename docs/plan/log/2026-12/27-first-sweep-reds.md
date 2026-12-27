# The first full sweep's reds: bead masks built on a frame, a missing card picture, faint text, a chip over the edge
Ships: none

The full sweep of 27 December (run 52072723967, at 09e1dbf7) left 45 Mac checks and 11 browser checks red. Read by
cause, four are plain faults in the app and one is a control that lost its place. They are here together.

- **A look that opens with drops of oil built its drops' shaders on the first frame that drew them.** `BeadMask.prepare`
  built the rings' pipelines ahead for every look, and Bead Drops became the default without that list following.
  57 of the 72 looks open with drops, so 57 asked for `beadDrops`, `beadHoles` and `beadFinish` while the show was
  already up. `openingOf` now says which of the two masks the look draws and only that one is built ahead; with it goes
  `upsampleDelta` for R32, which a plate with oil asked for in the same way. `npm run openbeads` holds it: it drives the
  app's own `BeadMask.draw` for every look against a cache that records. Late builds 57 looks before, 0 after; built
  and never used 0. Its control, the old list, is caught on 57.
- **Ferro Drop had no picture on its card.** Its look came after the last run of `npm run lookstills`. The still is
  drawn by the same script on Dawn in Node, 4.3 KB. `npm run looksgrid` names two pictures now where it named three.
- **Text at half strength.** Labels in the pickers for building a look, two buttons on the phone's own panels and the
  camera tiller's trap button stood at 0.45 or 0.5 while switched off, under the 0.6 `npm run readable` asks.
- **The zoom chip hung over the plate at 1024 wide** in GitHub's browser, whose letters are a hair wider. The short chip
  gives up a little of its padding.
- **`npm run foamlight -- --part=look` stopped at its control.** The control finds the shader's read of the meniscus by
  its exact text, and #2468 reads it twice. It now switches off the one flag both reads ask. The bar, the inputs and
  the picture compared are the same.

Not touched here because an input or a bar would move: they are for the owner.

## Found
- **19ak-102** (S): `looksgrid` still names `spark-field`'s still (luminance spread 5.1 and colour 11.8, under 20) and
  `cut-gels` beside `gel-pool` (19.1 apart, 20 or less fails). Spark Field needs a still from a moment with more sparks.
- **19ak-103** (S): `foamlight`'s line "on the same cords" is red since #2590 gave Foam Light a snare that drops soap
  and Foam Cells none.
- **19ak-104** (M): whole displays no longer build on software WebGPU since #2002, which takes the device down in
  `framereads`, `framegroups` and `leandisplay` on GitHub's Linux; all three draw on a Mac. The lab moving to the Macs
  (50h-25) ends it.

## Notes
- **38h-16bq**: a look's bead mask is now built before its show opens. The Mac's `npm run startup` is owed one reading.
