# 12-tv-loops-5u-c, 15e-9, 47p-7c-2s: the Air's readings of the night of 2026-12-18

Ships: 12-tv-loops-5u-c, 15e-9

Five owed Mac readings taken one at a time under maclock on the MacBook Air (Apple M4), in a fresh
worktree at `main` `27b2a2ade`, from 8:31 PM to 2:10 AM PT. Three answer their need and their files
are deleted here; 47p-7c-2l and S16 stay with a dated line each. 48q-5's pace film was not taken:
its check needs Splodascope back in `src/presetsPace.ts` and a film from a harness its line does
not name.

**12-tv-loops-5u-c** (`npm run dyeprobe -- --mode=render --ledger=25:2000`, exit 0; 14,460 frames
in 63 min, 181 ledger reads from step 2,000 to about 28,700, no error, no non-finite value).
`decay`'s `gapd decayBodies#1` row read 0 in all 181 reads, as 5u-b meant. `slumpApply` has its
own dye row (`dye slumpApply#1`, 0 blue a step) but no `gapd` row: the slump's join carries it.
The water's blue fell from 30,375 at step 0 to about 10.7k by step 2,800 and then drifted down
(9.6k at 9.3k steps, 8.6k at 14.8k, 8.5k at 28.7k; after step 4,000 median 9.2k, min 8.0k, one
sample at 26.0k). It never climbs, but it sits under the 5u band (13-26k), not in it; the water's
mean blue went from 0.032 to 0.026. The largest gap row left is `gapd splitJoin#1`, never 0:
-400 to -3,200 blue a step (mean -900, max 3,574 in size). The `bodyPartition` gap rows pair up
and cancel; `airShedSplit` reads about -1.

**15e-9** (`LAB_ALL=1 npm run glarelight & LAB_ALL=1 npm run sensornoise & wait`, one maclock
run, exit 0). Both got past `launchChromium` with their main readings. glarelight 5/5: under
Physical, Classic bloom keeps 0.9998 of the light, Light Classic 1.6014, the control moved 2.29%;
veil past 0.05 of the frame, Classic 40.45%, Standard 36.68%. sensornoise 6/6: photon-transfer
line a 1.66e-4, b 7.08e-8 ± 7.92e-8, worst level 1.1% off, variance grows as S^1.00; black slide
mean 0.000, max 0. Each had its own bundle (`lab-page-49594-1.js`, `lab-page-49593-1.js`), and no
`lab-page-*.js` or `.meta.json` was left in `node_modules/.cache` after.

**47p-7c-2s, read and failed** (the repo's Electron app through Playwright, `?debug`, same profile
and port for both launches, 60 s each, load 3.6). The second launch does not open on the held
grid. Chemical Clock: launch 1 opened at 512 (6.2 s), then 384 at 10.2 s and 256 at 50.7 s, and
left the memo at 384 held; launch 2 opened at 512 again (3.4 s), not 384, and walked 384 and 256
at 7.4, 11.4 and 15.4 s (200 of 229 samples over 11 ms, worst frame 102 ms). Lava Lamp: launch 1
512, 384, 256 at 5.8, 9.9, 14.0 s, memo 256; launch 2 opened at 512, not 256, and walked the same
ladder (93 of 232 over 11 ms, worst 182 ms). No `1024²` line in any launch. The memo's key (build,
GPU and look) matched; the replay in `npm run rungs` passes, so the real path differs from it.

## Found
- **47p-7c-2x** (S, bug) A real second launch opens at 512 although the memo holds 384 (Clock) or
  256 (Lava Lamp) for the same build, GPU and look. Either the memo is not read when a look is
  applied after launch, or the opening rung ignores it. Find which with the bug page's quality
  lines and make `npm run rungs` cover the path the real app takes.
- **12-tv-loops-5u-d** (S) `gapd splitJoin#1` reads -400 to -3,200 blue a step on every read, the
  largest gap left; and the water's blue settles at 8-10k, under 5u's 13-26k. Find where the join
  loses blue.
- **S16b** (S) The native app's local server would not play `/landing/films/effervescence.mp4` in
  the wall's page (MediaError 4). No video MIME type or byte-range handling was found in
  `mac/Sources/ChromaGlassShellCore`; serve video with its type and 206 ranges. Likely cause, not
  proven.
- **S16c** (M, bug) After WebKit's GPU process is killed, a new one starts but the page sends no
  frames for at least 30 s and the Metal wall stays dark. Watch longer, then make the page rebuild
  its device.

## Notes
- **47p-7c-2l**: six runs, only 2, 4 and 5 with clean controls; the load never fell under 4.
  Hitches a minute (est where marked in the run): run 2 submit classic 21.8, soap-film 25.7,
  oil-and-water 213.1, chemical-clock 947.0, lava-lamp 43.6, ferro-paint 19.8; run 4 plain
  578.9, 116.9, 212.9, 19.8, 131.8, 56.5; run 5 submit 12.9, 34.7, 75.3, 154.6, 22.8, 22.8.
  Run 1 plain (twin control 8.1): 413.0, 109.0, 225.9, 32.7, 629.4, 432.0. Runs 3 and 6
  (twin beside) failed under deploy shards. Soap-film's single 149-320 ms stall is in every run.
  The need stays.
- **47p-7c-2s**: read on the Air and failed (above); it does not ship until 47p-7c-2x is fixed.
- **S16**: half read; the need stays (see S16b, S16c).
- **48q-5**: not taken (above).
