# 13-native-6b-6, 13-native-6b-7, 46e-7e-8b and 53-5b-4: the MacBook Pro's readings of 2026-12-18

Ships: 46e-7e-8b, 53-5b-4, 13-native-6b-7

Four needs only the MacBook Pro (Apple M5 Max, Metal; adapter "Metal driver on macOS Version 27.3")
could answer, taken in one held session under maclock at `main` `d8dbff9`, plugged in, on the
built-in 120 Hz display (not mirrored). Their need files are deleted here. One caveat runs through
all of them: the screen was **locked** for the whole session (every screen capture shows the lock
screen), so the headed pages drew behind it and no window was judged by eye. The display pipeline
still ran (framecost read 120.5 Hz with no missed refresh), so the timing rows stand; the one
number the lock plainly spoiled is the Dawn wall's presentation rate (6b-7 below). GPU load before
each run: 0% at setup, 14% at the batch's start, 7% and 50% before the two 6b-7 runs (the 50% is
over the 30% guard and was seen only afterwards; likely the lock screen's moving wallpaper, not
confirmed).

**13-native-6b-6, the app's engine in the helper, on Metal.** `npm run enginehelper`: twelve runs
in 17 s, all fourteen wire lines ok, and every Dawn line ok but one. Ready at 256², 100% lit,
44 colours. Lamp Warmth 0 → 3.75 reaches the whole display at frame 361 (3 s): 36.83 levels, red
over blue 122.0 → 222.4, 39 colours (cloud: frame 14, 36.50 levels, 122.6 → 222.7). Turbulence stir
0 → 4.000, 1.03 levels (control 0.24). Speed ×5: dt 0.00059 → 0.01215, 20.58× against 20.58×,
1.05 levels. Hold: 0.0059 s and 6 steps against the bare run's 0.0108 s and 11. Galaxy dyes
7 17 18 21 20 8, 125.77 and 130.53 levels. Classic laid again lays 20 1 17 0 7. Turn 0.0142 rad in
40 frames, 3.03 levels (cloud 0.0526). Lags 0.1 to 0.9 ms. **Red: the control line**: one block
of the control run's frame differs from the bare run's by 1.21 levels (bar 0.5); the desk was taken
and the clock answered. The readings the need waited on are in, so its file goes; the red line is
13-native-6b-6a below, and 13-native-6b-8 stays behind it.

**13-native-6b-7, the page's plate on the Dawn helper in the built app.** `swift build` in `mac/`
passed (18.7 s, warnings only). The page was driven through its `?debug` check hooks
(`--check-eval`), not by hand: `chromaglassApplyPreset('galaxy')`, then 31 Lamp Warmth patches
0 → 3.75 over 3 s; both app runs exited 0 with nothing on stderr. Counts after 20 s: fromPage ask
493, command 2, desk 5, ear 1, open 1, scene 2, settings 33; toPage answer 493, ready 1, status 20;
refused 0, dropped 0, waiting 0, errors 0. The second run (`--png`) took the plate's surface before
and after the fader: settings 2 → 33, red over blue 1.47 → 13.90, mean blue 38 → 5.5, lit 35% →
37%, so the plate draws the look and follows the fader (read from the surface, not seen). The
page's console shows `[engine mac] … stays on the page` once for each of three types (frame, calls,
rect), each "a page canvas's, not the helper plate's", with no fault, error or rejection. The wall
presented only 77 of 2237 frames (11.2 Hz, about 46 ms latency) behind the lock screen:
13-native-6b-7a.

**46e-7e-8b, toprung at 120 Hz.** `npm run toprung -- --looks classic,lava-lamp --seconds 90`,
exit 0; each look ran this build's way (once) and the draw-every control (every). Screen scale:
Classic every ends 512²@1 with 0 step-downs, once 512²@1 with 1 (an "over" at 105 s, at 2 px 19%
of the time); Lava Lamp every 512²@1 with 0, once 512²@2 with 0 (2 px 100%). With
`--display harness`: Classic every 512²@1 with 0, once 384²@1 with 1 (a carry at 5 s, never back
to 512²); Lava Lamp every and once 512²@1 with 1 each (up to 768² at about 11 s, back at about
15 s). Both runs write the same `toprung.json`, so the second overwrote the first: 46e-7e-8c.

**53-5b-4, the per-refresh cost at 120 Hz.** `npm run framecost -- --seconds 20 --settle 60
--no-record`, exit 0, 120.5 Hz, 0 missed; medians of the four quiet reads, ms (GPU lag, timed work,
lag − timed): 1440×900 at 1×: Classic 384² 9.30, 6.88, 2.42; Chemical Clock 1024² 15.00, 11.83,
3.17; Lava Lamp 512² 8.85, 6.69, 2.16. `--display native` (3024×1652 at 2×, HDR): Classic 512²
13.85, 9.16, 4.69; Chemical Clock 768² 9.65, 7.69, 1.96; Lava Lamp 512² 10.40, 8.20, 2.20. Against
the governor's own work figure instead of the timed passes, lag − work is 2.2 to 2.7 ms in every
case: a little over `FRAME_RESERVE_MS` (2 ms), 53-5b-5. Whether `LEAVE_OVER` should sit nearer 1
for a stepping frame is the Air's question (its Clock missed at 13.0 p50) and is not answered here.

## Found
- **13-native-6b-6a** *(Claude Code; S, mac: mbp)* `enginehelper`'s control line is red on Metal:
  Lamp Warmth set to its own value, a desk patch and a clock ping leave one block 1.21 levels from
  the bare run (bar 0.5); every other line, and the whole run on software Vulkan, is green. Find
  whether the control run is a frame apart from the bare one on a real GPU's pacing or truly drawn
  differently, and fix the cause, not the bar. Blocks 13-native-6b-8.
- **13-native-6b-7a** *(Claude Code; S, mac: mbp)* the Dawn wall in the built app presented 77 of
  2237 frames (11.2 Hz, about 46 ms latency) with the screen locked; read its presentation rate
  again with the screen awake and unlocked (need filed).
- **46e-7e-8c** *(Claude Code; XS)* `toprung` writes one `toprung.json` whatever `--display` says,
  so a second run overwrites the first; and on the MacBook Pro both `toprung` and `framecost` warn
  the headed window opened at 1512×826 on a 1512×993 screen, not full screen.
- **53-5b-5** *(Claude Code; S)* set `FRAME_RESERVE_MS` from the two Macs' readings: the 120 Hz
  Mac's lag minus the governor's work is 2.2 to 2.7 ms against the 2 ms the line reserves.

## Notes
- **13-native-6b-6** 13-native-6b-8 waits on 6b-6a now, not on this reading. The session ran from
  a Remote Control start on the MacBook Pro's no-folder environment (the first start failed to
  open, the second ran); the screen had locked before the batch began.
