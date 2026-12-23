# 19ak-73: main's standing app and show reds, dated and sorted

Ships: 19ak-66g, 19ak-73b

The show and app half of main's standing Mac reds (red on every deploy since 958e5f7, 12-22),
23 lines, each dated with `npm run culprit -- --check '<name>' --back 200` at fb1d940 and read
per Mac (owner-mac the Air, owner-mac-b the MacBook Pro) before blaming a merge. Most are old:
red on every deploy the window reads (deploy 1869, 12-19, onwards), so no merge of this week is
their cause. Three are new this week and have a merge to blame, and two of the old ones were the
check, not the plate. Two are fixed here:

- **The grain inside the dye** (`npm run grainedge`, 19ak-66g): Foam Light, the one look with a
  dark field, lays no dye of its own, and under the stop the nine dyed pools draw black where they
  are level, so only 8576 edge and 14806 body pixels of 518400 were lit on the Air (1.7% and
  2.9%, under the check's 3% floor), it threw, and no look's line was read. Foam Light is now
  asked under its stop, as Roy is under its print and Moiré Ripple under its sheets: the same
  light and dye with the lamp let through (row "foam-light (under its stop)"). Cloud: foam-light
  edges 7.7%, body 39.2%, texture 0.303 (twice the grain 0.777); its back plate 7.8% / 40.3%.
- **The physics, soap line** (`npm run physics`, 19ak-73b): since 38c-2 (#1993, the owner's card
  "Soap always spreads") a poured soap drives the Marangoni spread at Surfactant Flow 0, and the
  line's control was that very soap at 0, so it read the dial's extra over the soap's own (6.2%
  gone on the Air at deploy 2066 against a bar over a fifth; red on both Macs since 2065, the
  first deploy after #1993). The control is now the same drop with no soap behind it, as #1993
  gave soap.mjs and liquidsgpu.mjs on the same card. The bar is unchanged.

The step's fade (`npm run bodydecay`, "binds 6 entries against the layout's 8") is the check
binding two of its kernel's four reads; the open "Write the rest of the owed check lines" PR
makes the same fix, so it is left to that PR (8 of 8 ok in the cloud with it).

## Found
- **19ak-73a** (S, Claude, open): `npm run startup`'s two lines, red on every read for longer
  than 30 merges (19ak-67d), are the opening's wait list, not a regression: `mixBeadLay` is
  prewarmed but not waited for (src/gpu/fluid.ts, the `['mixBeadLay', [RGBA32], false]` entry)
  and is built on the opening's frame; the lift and stir kernels' `:thin` variants are waited for
  only with `open.oilLift`, so Comet, Galaxy, Cyberpunk and more ask for them unwaited; the
  plate's `plate blit bgra8unorm` and `plate/surfaceWrite` are not prewarmed (src/gpu/plate.ts).
  Fix in those two files once the open "58-2b" dish PR, which edits both, has landed.
- **19ak-73b** (S, Claude, shipped here): the physics soap line's control, above.
- **19ak-73c** (S, Claude, open): "The liquid runs through the grooves in the glass" has been red
  on every run since its own PR (59-9, #1990, deploy 2062): line 7 volume 0.9135, fastest 0.499,
  on the Air. The check and the channels came in together, so the reading says what the grooves
  do; read it in the cloud (`npm run grooves`) before choosing the cause.
- **19ak-73d** (S, Claude, open): "The album's plate carries from song to song" red from deploy
  2062 on the Air and 2066 on the MacBook Pro (correlation 0.034, bar at least 0.6); suspects
  #1990, #1991, #1984, #1985, #1992, all of which change what it reads. Bisect on the Air.
- **19ak-73e** (S, Claude, open): the Mac lines no merge can be blamed for yet, because the
  runner changed between their last green and first red (the shards alternate the Air and the
  MacBook Pro, and the bars are per Mac): "Go eases the rotation route" (first red 1982, 21 of 35
  windows, on the Air every read since), "The frame on its own thread" (first red 1922 on the
  MacBook Pro, ratios 0.72, 0.60, 0.89 against at most 0.25: the 19ak-64h bar), "The phone's
  fingers" (first red 1959 on the Air, 66% against 67%), "Every tool does what it says" (first
  red 2022 on the MacBook Pro, 309 → 188) and the three Dawn plate lines (desk, film, hands and
  ear; first red 2066 on the MacBook Pro, the merge between is #1998, read on the Air first:
  "half-float again after 1 wall frame", film 25 of 30, hands 18.51 against 18.29). Each wants
  one read on the other Mac before a bisect.

## Notes
- **19ak-66d**: forces (Hold Apart aspect 2.500 → 2.493), air lens (camera 1.10, bar 0.85 to
  1.05), every layer's surface ((f) −0.264 against 0.288) and wind (ferrofluid +27.49%, oil
  +4.50% against colour +12.79%) are still red on every deploy read back to 1869 on both Macs.
- **19ak-66e**: the grating reads 80.7% (bar under 75%) on the MacBook Pro at deploy 2066.
- **19ak-67b**: "A show night" red on all 59 reads back to 1869, readout 2.0×.
- **19ak-67c**: "The press and its lift" now red on the Air too, every read back to 1869 ("0
  fingers let go").
- **19ak-67d**: "The show opens without stopping" is 19ak-73a.
- **19ak-69b**: "The A/B deck dissolve" first red 1896 (suspects #1813, #1815) reads "photo looks
  1, the Go wired false" on the Air at 2066; "Each projector's focus" first red 1944 on the
  MacBook Pro (last green 1937; #1851 and #1846 changed the check) reads "worst 1 level at the
  default" on the Air.
- **19ak-64h**: the engine in its worker, 6.8 against 6.2 ms at the 95th on the MacBook Pro, red
  on all 53 reads since 1869: the bar is the owner's (needs/19ak-64h-worker-lateness-bar.md).
