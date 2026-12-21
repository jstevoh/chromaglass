# The MacBook Pro's Metal readings of 2026-12-21: locked screen again, 52-13a-5 answered, heldpress bisected

Ships: 52-13a-5

The MacBook Pro (Apple M5 Max, Metal) took the 23 needs marked `Mac: mbp` in one session under
maclock at `main` `394b352`, Metal readings first, the 16 `Mac: any` needs left to the Air. It
finished in about an hour. Before the first run the maclock waited about six minutes for a deploy
shard, the GPU read 56% (a deploy's headless WebGPU shard was still on it) and the desktop Claude app
was open. **The screen was locked** (`IOConsoleLocked` true) for the third night running, so every
headed, presented-rate and frame-rate number below stands only as a smoke test: the plates ran at
about 5 frames a second against a refresh the locked console reported at about 8 Hz. Most need files
stay open with this reading added to them; only 52-13a-5 is settled.

**dawn.node** (what 13-native-6a-1 and 6a-2b wait on): `mac/dawn/build.sh` exit 0 (an incremental
relink of the 0.6.2 build), minos 26.0 against SDK 27.3, `importIOSurface` a function. The readings
below ran on that build.

**52-13a-5, per-kernel limiters by metalperftrace.** The tool is on macOS 27 but its overview of a
recording around `npm run stages -- --grid 768 --seconds 10` says "No game performance session
found": it reads games' performance sessions, not a WebGPU step, so it gives no limiters. As the
need said, the file is deleted and the question goes to 52-13a-8. The stage shares at 768² (locked,
215.7 ms a step, 4.3 steps a second): advect dye 57.4%, mix 19.9%, carry heat 17.4%.

**19ak-67c, heldpress on the Mac at each suspect.** #1747, #1752 and #1753: 12 of 12 ok. #1754
(`bde6fb7`) and #1755: 17 of 18, both "FAIL flat at a pressure of 0.4 … 0.17 of the far flow radial
about the middle, 0.51 about the press (under 0.5 to pass)". #1754 is the merge that added that red
line (12 checks before it, 18 after). Main at `394b352`: 19 of 20, the flat line passes and a newer
one fails: "FAIL on every plate … squeeze film slows as it thins (Stefan) … (0.95 of it)" (19ak-67f).
`npm run culprit` named nothing for "The press and its lift" or "The show opens without stopping":
"40 deploys of main, 40 did not run it", so the show-opens half stays in the need file.

**Smoke readings that held (screen locked).** 13-native-6b-3 `npm run helperfilm` 8 of 8 ok, the
app with `--film` 302 frames, 0 errors. 13-native-6b-3b 120 s, 661 frames, 0 dropped, 0 errors.
13-native-6b-9/10 HDR: 2 grabs, display-p3 rgba16float, lit 0.74; `--sdr`: srgb bgra8unorm, lit
0.43; 0 errors. 13-native-6b-19/21: P3 grab ok (display-p3, rgba16float, lit 0.97), GPU 4.83 ms
with MetalFX off and 8.85 ms on. 13-native-6b-2: 454 frames, 0 errors. 13-native-6b-14e: the wall
helper killed with `kill -9` at 20 s reads "the helper ended (9) after 97 frames", no frames after.
13-native-6g: `npm run macshell` all 18 plate lines ok (9 headed lines red, all the lock); plain
launch brings the helper up and writes no `plateByMetal`; `CG_METAL_PLATE=0` no helper, nothing
written; `CG_DAWN_NODE=/nowhere` writes `refusedBy` naming the build ("its helper ended (1) after
0 frames") and the next plain launch plays the page's plate, as it should.

**What did not hold.** The three `--under-page` launches (6c, 6c-2, 6b-14) wrote no report and
nothing on stdout or stderr (13-native-6b-14l). The helper died with SIGSEGV (exit 11) twice: after
147 frames with `--png` once the P3 grab was taken, and after 81 frames in a Record take with
`--from-page` (13-native-9e). `npm run enginehelper` 31 ok, 2 FAIL (13-native-6b-11a). 13-native-7's
view-clock control did not come out worse than the wall's at 768² and 1024² (below).

## Found

- **52-13a-8** (S, open): per-kernel GPU limiters for a 768² step another way than metalperftrace
  (it reports "No game performance session found" for the WebGPU step): a Metal GPU capture of the
  helper (`MTLCaptureManager`, Xcode's counters) or Instruments' Metal System Trace with Dawn's
  shader labels set, so the four heaviest kernels can be told apart. Decides 53-59, 53-60 and 53-8.
- **19ak-67f** (S, open): `npm run heldpress` on the MacBook Pro at main `394b352`, 19 of 20: "FAIL on
  every plate … squeeze film slows as it thins (Stefan) … (0.95 of it)". The flat-at-0.4 line #1754
  added (red at #1754 and #1755) passes on main. Bisect the Stefan line from #1755 to `394b352`.
- **13-native-6b-14l** (S, open): on the MacBook Pro with its screen locked, the debug app launched
  `--dawn-plate <out> --from-page --under-page` (alone, with `--film`, with `--grab`) writes no report
  and nothing on stdout or stderr, so 6c, 6c-2 and 6b-14 have no reading. Find whether the launch
  stops before the plate (a window that never comes up behind the lock) or the report is never
  written, and make it write a report that says which.
- **13-native-9e** (S, open): the Dawn helper ends with SIGSEGV (exit 11) twice on the MacBook Pro:
  after 147 frames in a `--png` run after a P3 grab, and after 81 frames in a `--record --from-page`
  take (HEVC Main10 HLG, 13.7 s of 30). Also the "hdr" take without `--from-page` came out h264
  bt709 SDR, 28.6 s. Read both again unlocked; if the crash stays, take the crash log.
- **13-native-6b-11a** (S, open): `npm run enginehelper` on the MacBook Pro, 31 ok, 2 FAIL: "a grab
  reads the plate from surfaces an import's way (no COPY_SRC): … again after 1 wall frames (bar 4)"
  and "Turbulence → 1 between frames reaches the app's step (stir 0.000 → 4.000): 0.42 levels from a
  bare run … (bar > 1 and 4× a second bare run's 0.17)". Both after the screen locked; take again
  unlocked before reading them as faults.

## Notes

- **13-native-6g**: the ten quits ran after the `/nowhere` launch had refused the build, so none of
  them ran the helper and the reading that matters most was not taken. The need file now runs the
  ten quits first, on their own fresh data folder.
- **13-native-7**: wall clock at 512/768/1024: 100/100/98.5% whole refreshes, paint-to-light
  46/327/437 ms. The view clock (the control) at 768²: "FAIL control … view clock, 120.0 Hz: 99.2%
  of 496 frame gaps whole refreshes, 0 under half of one, 0.211 frames a refresh; paint-to-light
  124.1 ms (bar: under 90% whole, or some short)", the same at 1024² (98.7% of 149). With the
  screen locked the control is not a control; take it again unlocked.
- **13-native-6b-7a**: 206 frames, 5.1 fps, 7.9 Hz, 238 missed a minute, GPU 8.1 ms, 0 errors:
  locked, not a reading.
- **53-5b-5a**: browser half only (120.5 Hz): Lava Lamp held 512², not 768², 0 missed, GPU lag p50
  10.2 / p90 11.5 ms; Chemical Clock settled at 768², not 1024², 93.8 missed a minute, p50 8.3 / p90
  15.1 ms. Locked; the native half has no driver yet.
- **13.3-7**: not taken; libndi.dylib is not on the MacBook Pro (NDI Tools not installed).
- **13-native-4d-2**: not taken; needs Developer ID credentials at the Mac. 4d-3 and 6b-14d need a
  packed or installed signed app; 3b and 3e are hands-on.
