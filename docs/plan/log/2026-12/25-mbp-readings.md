# 54i-13f, 50c-2m, 13-native-6b-13: the MacBook Pro readings of the night of 12-24

Ships: none

34 pieces in one maclock hold, 12:33 to 2:06 AM PT on 12-25, at main `0ea4fc01d`, screen on and
unlocked (a screenshot before each), built-in XDR, AC power, projector off. **A debug build of the
app from outside this batch sat in front the whole time at 54% of the GPU and about 105% of a core.
It was left running. Pass and fail of behaviour stand; no frame rate below is clean.**

Answered, and their need files deleted (all four items were shipped by earlier entries):
- **54i-13f**: the helper lived the whole 110 s. laneAnswers 4, 8, 12, 16, 20; laneAge under 5 s;
  tapAge median 70.3 ms at start, then 56.06, 56.00, 55.93, 53.35 (p95 76.5, 56.8, 56.3, 54.3);
  earHop 1.3 down to 0.7 ms.
- **50c-2m**: the control asked 777 for 777 frames; the worker 776 for 776 at 60.0 a second, 776
  pictures, no hole, sound 12.9 s of 12.9. The 120 s Classic film ran 121 s with sound.
- **13-native-6b-11, 6b-13**: the page reloaded by killing its web process at 12 s: reopens 1,
  closes 0, dropped 0, errors 0, GPU errors 0. enginehelper all ok on Metal.

## Notes
- **19ak-77c**: still red. enginehop and enginehelper ok; helperfilm 1 FAIL (29 of 30 frames drawn,
  1 dropped, bar 0; oldest frame 130.77 ms). Tap age median 30.17 ms, p95 30.78.
- **13-native-6b-3**: FAIL. 5.0 fps at 7.5 Hz, 0 errors, `film.helper` `{}`, decoderDrops 3014, grab
  centre (141, 78, 12) against the film's (48, 192, 96), 114 levels off, bar 24.
- **13-native-6b-9, 6b-10**: partly. HDR rgba16float P3, headroom 16, grab lit 0.999, then the helper
  ended (11) after 149 frames; `--sdr` ended (11) after 68 frames with no grab. No external SDR display.
- **13-native-6b-14**: `--under-page` writes its report now (6b-14l): 4755 frames, 118.8 fps, GPU
  0.09 ms, 1326 x 684, grab lit 0.77. Hand steps not taken.
- **13-native-6c**: under the page with the film, 117.5 fps, 0 errors; `film.helper` named 1197, drawn
  1190, skipped 7, mean age 8.97 ms; web process CPU 3.6 to 5.9%. Grab centre (13, 82, 243), not the
  film's green. No before-build or poured-video run.
- **13-native-6c-2**: not answered; the helper ended (11) after 227 frames, Preview steps not driven.
- **13-native-6b-14e**: partly; the wall's helper killed at 20 s reads "the helper ended (9) after 84
  frames", no take-back line. Preview kill and 2x/1x drag not taken.
- **13-native-6b-14i**: the plate was taken back in place after 2646 frames, "0 of 4 scripts out, no
  reload", note at 25.1 s. The cue read null again, so the set's cue is unchecked.
- **13-native-6b-19, 6b-21**: P3 grab lit 0.99; MetalFX off 113.4 fps (0.088 ms), on 118.9 fps, 3110
  of 3110 presents at 0.334 ms. Patch compare and the take beside the wall still owed.
- **13-native-6b-22**: FAIL. From-page plate 4.8 fps at 7.6 Hz, GPU 12.3 ms, 0 errors; under the page
  118. The older-commit arm was not re-run.
- **13-native-6b-29**: half. Plain launch with a forced failure hands the plate back (note at 1.0 s,
  page's plate lit at 20 s). The report launch (`--dawn-plate --from-page --under-page`) does not: "the
  helper could not open the plate", 0 frames, no take-back in 37 s. Unforced 119.3 fps.
- **13-native-9e**: the helper still ended with code 11 in four runs (6b-9 HDR, 6b-9 `--sdr`, 6c-2,
  and the launch after 6b-29's).
- **13-native-6g**: ten quits clean again (5 AppKit Quit, 5 Ctrl-C); `CG_METAL_PLATE=0` and
  `/nowhere` behave as before. The View tick by hand still owed.
- **13-native-6g-2**: 367 of 370 with `CG_DAWN_NODE` named. FAILs: 0 frames before the stream and the
  take, ambient TV stepRate null, `window.chromaglassDebug()` null in the check.
- **13-native-3a**: macshell 408 of 414. FAILs: the Record take and its file ("0.0 s"), the NDI menu
  rows, full screen with one screen, 13-native-2f (needs the projector), rate with a copy running
  (118.8 to 96.7). The host tap line passes.
- **54n-2c**: `macshell -- --core` 336 of 336. The three hand steps still owed.
- **13-native-7**: 22 ok, 2 FAIL. Grid 512: 116.7 a second, 99.8% whole refreshes, paint to light
  56.7 ms; 768: 16.7 a second, its view control 94.1% (bar under 90); 1024: 5.8 a second, wall 93.3%
  (bar 95), 408.8 ms.
- **46j-4b**: bubbles 16 of 18 (plate not still; dye under the bubbles 1.648 against 1.167). The same
  16 of 18 with `--worker` (50c-2d, 50c-2e); `crash --worker` 42 of 42, `bottles --worker` 45 of 45.
- **58-3a**: macrodish 4 of 4 again. The Air still owed.
- **52-8**: caustics 11 of 11 again. The owner's eyes still owed.
- **14ag-11**: wgsl ok (whole 2558 ms, stripped 871 ms). leandisplay 1/2 FAIL, roy (closeup) 3 of
  102400 bytes; that stopped the chain, the rest is queued.
- **47b-9**: darkfield 13 of 13; leandisplay 1/2 the same FAIL.
- **38h-12**: closeupdepth 5 of 5; airlens 8 of 11 (16 to 17% at tilt where the law says 2%).
- **9t-6**: magnet-garden 5.21 ms a step, ferro-paint 3.91, at 384². No split by patch count.
- **54i-2b, 54i-2e**: remotestamp and timers ok; a real phone and OSC app are still by hand.
- **53-12d-5**: startup 6 of 9, the same pipeline FAILs; first step at 0.76 s.
- **55-47c**: doherty 8 of 9. Desk 47 of 47 (slowest 31 ms), phone stage 20 of 20 (48 ms), dock 6 of 6
  (49 ms), phone sheets 23 of 24: phone-tilt showed nothing in 1500 ms.
- **57-19**: Classic on a kick, difference median 3.84, between beats 3.16, on the kick 4.92; without
  beatSqueeze 0.40, without areaPress 2.97, without plateCurve 6.58. Club 3.43, without beatSqueeze 0.21.
- **54i-12b**: phone 1 FAIL (portrait plate keeps 66%, bar 67); layout 106 of 108 (zoom chip outside
  the plate at 1024).
- **42a-7**: fx 23 of 23, ferrodrift 7 of 7, albumplate 5 passed. pools 1 FAIL (Velvet Underground
  81.8 / 93.4 / 53.2%, bar 85), neonmix 2 FAIL, classichand 1 FAIL (0.52, at most 0.3).
- **54i-16b**: not readable: the page has no door to `tapTimeOf` or the packets' stamps under `?debug`.

Not read: the Lava Lamp, stream, recording, NDI and projector needs; by-hand steps; 58-1 (closeupland
never opened the show, queued again). 50c-2g's worker films, 54r-1n-g's 20-minute stream-off arm and
the chain commands never reached are queued in a follow-up run.
