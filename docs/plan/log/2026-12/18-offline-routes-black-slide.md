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
and no pixel past 3 (measured mean 0.000, max 0 on the held sensor of #1704), with controls: the
camera's own target lays fresh noise on the darkest grey (49060 of 49152 samples differ between the
two moments), that grey reads 38 levels, and a made sensor with the #1578 draft's fault (signed
read noise clamped at nothing, then the display curve) fails the bar (mean 2.44, max 12) while
today's held noise passes it (mean 0.00, max 0). 6/6 (was 4/4). `npm run hdr` was red on
main at lines 10 and 12 (12/14): line 10 compared Classic's display grain with Physical's sensor
noise (4.15 levels apart), so both cameras now render with grain off (a `grain: false` chain option
in the lab); line 12 pinned the old `physDisplay(col * pow(vig, 2.2))` line, and now pins the
sensor block instead and fails on `hash(` or `physDisplay(` in it. 14/14.

## Found

- **52-10c** (S, open): sensornoise line 4's made sensors are worked in Node from the shader's
  constants, so they show the bar can tell the #1578 draft from today's held noise but line 5 has
  never gone red on a real render. Give the lab a switch that takes the hold out (`held` at 1 in
  `sensorChannel`, so read noise reaches black), render the black slide with it on SwiftShader, and
  require line 5's bar to fail.

## Notes

- **52-10**: #1704 (19ak-65b) landed while this was open and took the pedestal and toe out: the noise
  is now held off where the signal is under about three noise widths, so black measures exactly 0
  and the old control (read noise visible at black) could no longer pass. The control now reads
  fresh noise on the darkest grey instead. On the toe sensor black's max sat at the bar (3 of 255).
- **14h**: a failed dynamic import still leaves a resource-timing entry (status 0), so line 4 counts a
  chunk as loaded only on status 200.
