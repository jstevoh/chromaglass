# The MacBook Pro's readings of 2026-12-22: screen on all night, the slow page plate is not the lock, a bead-list binding bug

Ships: none

The MacBook Pro (Apple M5 Max, Metal) took every need marked `Mac: mbp` in two maclock sessions at
`main` `4506f10`, Metal and native readings first (21:50 to 23:44 PT), then the rest (00:01 to 01:00
PT). This time the screen was on and the display awake for the whole batch: `caffeinate -dimsu` ran
throughout, and before each run the session checked both that the console was not locked and that the
power log's last display event was "Display is turned on". The earlier "locked" nights were very likely a
sleeping display (macOS sets the lock flag for the sleep shield too), so this is the first batch whose
presented-rate numbers stand as readings rather than smoke tests.

**The page plate is slow with the screen on.** Every `--from-page` plate run paced at about 4.5 frames
a second against a refresh it measured at about 7 Hz: 6b-7a 4.4 fps / 7.2 Hz, 6b-2 4.3 / 7.3, 6b-3b 4.9 /
7.3, 6b-11-13 4.7. The same debug app at `--size 1024 --upscale 2` held 119.7 fps at 120 Hz (6b-21), and
`dawnplate --app` at grid 512 held 118.8 refreshes a second (7). So the slow numbers of the last three
nights were not the lock: something in the from-page path is (13-native-6b-22). 6b-7a's screenshot
shows the plate still on "Starting the graphics · 0 s".

**A WebGPU validation error on every page-engine run:** `[Buffer "bead list"] bound with size 16,
requires at least 96 bytes`, from the bead-rings compute pipeline and the display pipeline, after which
the frame's command buffer is invalid (13-native-6b-23). It may be why the page plate never leaves
"Starting the graphics".

The 19ak-66 MacBook Pro half is answered (lenstypes 14 of 14, take 9 of 9), so
`docs/plan/needs/19ak-66-fixes-mbp.md` is deleted; the Air half stays with the Air. Every other need
file read tonight keeps its file, with tonight's reading appended. Full logs and the summary table are on
the MacBook Pro under `~/cg-scratch/needs-2026-12-22-mbp/`.

Read in the same batch but not tagged `mbp`, so their need files are left to their lanes: 19ak-63d rimhold 6 ok / 1 FAIL (edge lens kept 87.0%, bar over 92%); 53-12d-5 startup 6 ok / 3 FAIL (77 of 89 pipelines built ahead); 46j-4b bubbles 28 ok / 4 FAIL; 50c-2d-2e worker crash 42 of 42, bottles 87 of 87, bubbles `--worker` the same FAILs, dyeprobe `--worker` never wrote film.mp4 ("Target page closed"); 54i-12b phone 601 ok / 1 FAIL (portrait, mic on, Recalibrate room "Waiting for audio"); 54n-2c macshell `--core` 219 of 219; 38r-11 rides 36 of 36.

Not taken, as each needs a hand or a device at the Mac: 13-native-3b, 3e, 4d-2, 6b-14d; 13.3-7 (NDI Tools not installed); 47p-7c-2n-b (projector and the owner); 47g (the owner's film).

## Found

- **13-native-6b-22** (S, open): with the screen on and the display awake, every `--from-page` plate run
  on the MacBook Pro paces at about 4.5 fps on a refresh it reads as about 7 Hz (6b-7a, 6b-2, 6b-3b,
  6b-11-13), while `--size 1024 --upscale 2` holds 119.7 fps at 120 Hz and `dawnplate --app` 118.8/s at
  grid 512. 6b-7a's screenshot shows "Starting the graphics · 0 s". Find what holds the from-page path
  (look at 13-native-6b-23 first).
- **13-native-6b-23** (S, open): on every page-engine run the WebGPU device reports `[Buffer "bead
  list"] bound with size 16, requires at least 96 bytes` for the bead-rings compute pipeline and the
  display pipeline, and the frame's command buffer is then invalid. The buffer is the `Grown` 'bead list'
  in `src/gpu/beadMask.ts`; the plate binds one empty bead (`blankBeads` in `plate.ts`) that is smaller
  than the shader's struct. Size the empty binding to the struct and add a check that fails on any
  validation error in a page-engine run.
- **13-native-9f** (S, open): no take from the native Record button has an audio stream (the HDR, page
  and SDR takes of 13-native-9), so a recorded show is silent.
- **19ak-67g** (S, open): a harness checked out from before the maclock bypass (`a92ee7ac`, #1677, 60
  merges back) waits on maclock while a deploy shard on the same Mac waits on ours: the startup bisect's
  60-back step held two deploys about 19 minutes until it was stopped. Bisect that far back only with no
  deploy queued, or with the old tree's checks run outside maclock.

## Notes

- **19ak-67** (startup red on the Mac): red at main, at deploy 1836 (`24fd205d`, #1749), its parent
  `7c3b74f2` (#1750), 10 back and 30 back (`cb5f696b`), the same two lines each time, so the red is older
  than 30 merges and #1749 is not its cause. The 60-back step was stopped (19ak-67g).
- **13-native-7**: wall at 512² 118.8/s, 100% whole refreshes, paint-to-light 57 ms; 768² 24.3/s, 124
  ms; 1024² 8.1/s, 294 ms. The view-clock control told the clocks apart at 512² and 768² but not at 1024²
  ("95.4% whole, bar under 90%").
- **13-native-6g**: SIGTERM five of five quit cleanly; SIGINT five of five never quit (likely the test:
  bash ignores SIGINT for background jobs), so a real Ctrl-C and menu Quit are still owed. macshell 290 ok,
  6 FAIL.
- **13-native-6b-14i**: killing the wall helper, the page took the plate back in place, 0 of 4 scripts
  out, no reload, mark kept, note at 25.1 s. Oddity: "helper ended (9) after 0 frames" (the forced plate
  in check mode drew nothing). The cue, desk-tab and projector parts are owed.
- **13-native-6b-14l**: `--under-page` wrote no report with the screen on too, so it is not the lock.
  6b-14, 6c-2 and 6c have no reading; 6c's WebContent CPU read 5.4–8.1%.
- **13-native-6b-9**: HDR grabs display-p3, lit 0.996. `--sdr`: helper ended (10) after 79 frames, no
  grab. **6b-19-21**: P3 lit 0.999; MetalFX off and on 119.7 fps, GPU 2.26 / 2.38 ms.
- **13-native-9**: the HDR take is still SDR (h264 bt709, 9e); the page take is HEVC HLG, 28.4 s.
- **13-native-6b-3**: helperfilm 7 ok, 1 FAIL (25 of 30 drawn). **6b-3b**: 584 frames, 0 errors.
  **6b-14e**: 85 frames, 1.7 fps, 76.4 Hz. **6b-11-13**: second open 0.3 s, device lost back 1.3 s, the
  control FAILs (0.99 levels against a bar of 0.5).
- **53-5b-5a** (browser half): Lava Lamp held 512² (768² 16.24 ms of 11), Chemical Clock 768² (1024²
  14.09 of 11). **52-8**: caustics 11 of 11 (4.17% / 4.91% / 10.44%); the film is owed. **54i-2b**:
  remotestamp 53 of 53 on the model; the real phone is owed.
