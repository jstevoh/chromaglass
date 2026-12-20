# 47z-2c: red owed checks for the stir count and the offline site

Ships: 47z-2c

Two checks written in the 50r pattern so Antigravity has buildable work with a printed pass mark:
each prints its owed lines on main, its controls hold today, and the PR that turns a line green
takes its id out of the run line.

`npm run stircount` (47z-2c) is rebuilt from #1451's branch with its review answered. Drops are
counted from about half the gap (radius 2.5 cells at 512²), each a 4-connected region at c ≥ 0.5
wholly inside the dish that holds most of its own oil (share 0.70, mean c 0.85), so the smear's
thin tail and the 6-cell speck floor never count. The zero-tension control #1451 was asked for
could not be one: `oilTension > 0` switches stages on (filmDrain.ts, fluid.ts), and the smear's
own exponent on main is −0.352, already near −1/3. In its place line 2 runs the same stir at an
eighth of the tension and asks the largest drop for half the full-tension one, as
(σ/rate)^(1/3) says, so a build that only sharpens every edge cannot pass. Controls: the pool laid
and its oil kept, the flow scaling with the rate (0); the still pool read back as one drop of R 64
within 5% (0b); a painted set of four drops, two specks and a thread read back exactly (0c: radii
29.97, 11.85, 6.00, 3.04 for 30, 12, 6, 3). Cloud smoke run at n 64: controls ok, lines 1-3 owed,
"3/3 checks passed (3 owed)". Its first 512² Metal reading is a needs file (the Air).

`npm run offline` (14h) builds, serves dist as Firebase does, visits once, then cuts the network
and empties the browser's HTTP cache. On main: 0 (worker in control, 13 entries stored), 0b (a URL
it never answered and a never-built /assets/ file both fail), 0c (offline reload brings the desk
back) and 0d (online, a chunk the host replaced with index.html still empties the store) are ok;
owed 1 (10 of 21 built scripts and stylesheets load offline, the rest never stored), owed 2 (no
self-hosted Geist woff2: the Google @import comes after tailwind's and the build drops it), owed 3
(with the server gone, a chunk missing from the store wipes worker and store and the tab lands on
chrome-error). "4/4 checks passed (3 owed)". A trial fix in startOver (wipe only when a no-store
fetch of a fresh URL answers) turned line 3 green with 0d still ok, so the line can be met;
navigator.onLine cannot meet it, since it stays true when only the server is gone.

Briefs for both are in the Antigravity plan feed of 2026-12-17 (53-16-stirdrops, 14h-siteoffline).

## Found
- **50r-5** (S, open): red owed checks for cloud-buildable Antigravity items, second round:
  `stircount` (47z-2c) and `offline` (14h) written with one skeptic pass each; more items to
  follow as the feed runs dry.

## Notes
- **47z-2**: `stircount` is the pass mark for its solver work (53-16's row, rung 2, the conservative
  phase field, first). It runs
  with no Film Hold and no oil bodies, so 53-16a does not block it.
- **14h**: the measured faults above are the check's owed lines; the pass mark is `npm run
  offline` with no --owed and `npm run sw` green.
- **52-4c**: not written as a check. By the real law the camera's view through the surface
  shifts by under a pixel, while the stand-in draws about 7 px (src/gpu camera.ts near lines 211
  and 276): which of the two the closeup should show is the owner's design call, and a closeup
  measure has to come with it.
