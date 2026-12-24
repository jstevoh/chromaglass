# The native app on the projector, read on 2026-12-24

Ships: none

The first reading of the native app with the show's projector plugged into the MacBook Pro: `main` at
`c58f94e80`, a debug build, one classic look. The link came up 3840x2160 at 30 Hz with no HDR (60 Hz
was offered only at 1920x1080 and below), and the sound output stayed the laptop's speakers. Every
launch put its wall on the projector by itself, the whole screen, with no click. No setting picks
which screen that is (the first one that is not built in), which the Projector menu in its own pull
request (13-native-1i) answers.

- **Default settings** (plate drawn by Metal): a black wall. The helper failed at open
  ("importIOSurface: no IOSurface") and the app ended by itself after 39 s, exit 0. The same with the
  projector drawn by Metal as well (45 s).
- **`CG_METAL_PLATE=0`, web view's wall**: soft and grainy. The canvas opened at 3840x2160, and within
  about 35 s the page had stepped down to 1920x1080 and solver 384, one cell every 10 projector pixels.
  73 paints a second, 30 shown, none missed (longest gap 43 ms).
- **`CG_METAL_PLATE=0` with the Metal wall**: the best of the four. 1920x1080, solver 512, enlarged 2x
  to 3840x2160, 115 frames sent and 30.0 presented a second, a new frame on each of 600 refreshes,
  1,696 of 2,296 never shown, no GPU error, about 70 ms behind.
- No arm put real 3840x2160 pixels on the wall.
- **Cable pulled and put back** after 15 s (web view's wall only): the app kept running, the wall sat
  on the laptop as a small window and covered the projector again 0.13 s after the display returned,
  same size and rate, no click, the sound capture still counting. It painted 72 a second before the
  pull and 118 after.
- **Display sleep**: both walls came back by themselves. The Metal wall came back soft (13-native-1k).

## Found

- **13-native-1k** (S, open): after a display sleep the page-fed Metal wall came back with a 960x540
  surface (4x enlargement) and had not recovered 30 s later. The plate-fed wall (13-native-1h, in its
  own pull request) reads its screen's size live; whether that also cures the page-fed one is unread.
- **13-native-1l** (S, open, read before 13-native-1h closes): the way back on the day, the page's
  plate with the web view's wall, stepped itself to 1920x1080 and solver 384 on the 30 Hz link. A
  guess, not measured: the quality stepping chases a frame rate a 30 Hz wall cannot show.
- **13-native-1m** (S, open): in both launches with a black wall the app ended by itself after 39 to
  45 s, exit 0 and nothing said. The kit ran a debug build through `--check-eval`, so read a normal
  launch first; and read what a second normal launch draws, since the arm run after the first failure
  was black again (it may have had its own data folder).
- **13-native-3a-4** (S, open): in one launch of a dry run on the laptop's own screen the system sound
  tap said it was running and made no callback in about 80 s; the launch two minutes later made 6,926.
- **13-native-1n** (S, open): with the projector plugged in, the sound output stays the laptop's
  speakers. Nothing in the app says where the sound goes or chooses it, so a show that means to play
  through the projector needs System Settings; the show-day card should say which is wanted.
- **13-native-1o** (S, open): after the cable was pulled and put back, the web view's wall painted 118
  a second against 72 before. Cause unknown: the canvas size and solver grid were not read again. Read
  both before and after a pull.

## Notes

- **13-native-1h**: the comparison it asks for has its first half: the Metal wall beat the web view's
  on the page's plate (above). The black wall at default settings is three faults, each in its own pull
  request: the helper cannot open the plate (13-native-6b-27), nothing gives the plate back when it
  cannot (13-native-6b-29), and nothing feeds the wall from the helper (this item). Still to read: the
  plate-fed wall, and true 4K.
- **13-native-6g-2**: the black wall at default settings is what this item is for. Check launches play
  the page's plate, so no check played what a performer's first launch plays.
- **54r-0e**: stays open. The cable half passed on the web view's wall (3840x2160 at 30 Hz, not 60);
  the changed paint rate after it is 13-native-1o. Not reached: a real system sleep (the display was
  dark 9 s and keep-awake holds were up), a closed lid, the cable on the Metal wall, and 4K at 60 Hz. What it waits on is in
  docs/plan/needs/54r-0e-sleep-lid-mbp.md and docs/plan/needs/54r-0e-4k60-owner.md.
- **50h-10**: a six-minute reading with the owner waiting at the laptop sat eighteenth in the maclock
  queue. A `--front` option is wanted. Do not rename or delete another job's ticket to jump the queue:
  its waiter makes it again and the head of the queue wedges.
