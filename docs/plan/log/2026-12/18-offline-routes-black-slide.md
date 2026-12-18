# 14h, 52-10: the offline routes and the sensor's black slide get their checks

Ships: none

**14h.** `npm run offline` proved the desk reloads with the network off and that every built file is
in the worker's store, but not that the other two pages a show leans on start from it: the cast
display on the venue network (`/?cast=true`) and the phone remote (`/?remote=1`). Line 4 opens each
in a fresh tab with the network still off and asks for the route's own root element, its own chunk
answered from the store, App's chunk not run, and our origin rather than the browser's offline page.
Control 4b takes both chunks out of the store, empties the browser's cache and opens them again:
neither renders ("ChromaGlass could not start. Failed to fetch dynamically imported module"), so the
line can fail. 9/9 (was 7/7). The remote opens on its Draw pad or its controls, so either root counts.

**52-10.** The sensor model landed in #1683; its two owed checks land here. `npm run sensornoise`
gains a black slide through camera, stock and finish at two moments, held to mean at most 2 of 255
and no pixel past 3, with controls: the camera's own target still holds light past nothing at black
(1702 of 98304 samples), the darkest grey reads 38 levels, and a made sensor with the #1578 draft's
fault (signed read noise clamped at nothing, then the display curve) fails the bar (mean 2.44, max
12) while the pedestal and toe pass it (mean 0.00, max 2). 6/6 (was 4/4). `npm run hdr` was red on
main at lines 10 and 12 (12/14): line 10 compared Classic's display grain with Physical's sensor
noise (4.15 levels apart), so both cameras now render with grain off (a `grain: false` chain option
in the lab); line 12 pinned the old `physDisplay(col * pow(vig, 2.2))` line, and now pins the
sensor block instead and fails on `hash(` or `physDisplay(` in it. 14/14.

## Found

- **52-10c** (S, open): sensornoise line 5's toe control is worked in Node from the shader's
  constants, so it shows the bar can tell two made drafts apart but has never seen line 5 go red
  on a real render. Give the lab a switch that takes the toe out (bp and the toe's knee at 0 in
  `sensorChannel`), render the black slide with it on SwiftShader, and require line 5's bar to fail.

## Notes

- **52-10**: the black slide's max sits exactly at the bar (3 of 255, one sample in about 98 thousand),
  and its tail is heavier than the Gaussian read-noise model predicts (13 samples at two levels or
  more where about 3 are expected), most likely the stock and finish curves near black. Any lift in
  the toe turns the line red; that is the point, but a red here is worth reading before blaming noise.
- **14h**: a failed dynamic import still leaves a resource-timing entry (status 0), so line 4 counts a
  chunk as loaded only on status 200.
