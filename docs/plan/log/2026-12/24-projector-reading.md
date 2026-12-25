# The native app on the projector, read on 2026-12-24

Ships: none

The first reading of the native app with the show's projector plugged into the MacBook Pro: `main` at
`c58f94e80`, a debug build, one classic look. The link came up 3840x2160 at 30 Hz with no HDR (60 Hz
was offered only at 1920x1080 and below), and the sound output stayed the laptop's speakers. Every
launch put its wall on the projector by itself, the whole screen, with no click. No setting picks
which screen that is (the first one that is not built in), which the Projector menu in its own pull
request (13-native-1i) answers. Mirroring, which still shows test runs on the projector, is listed by
that pull request too.

In the afternoon the owner changed the cord, the link came up 3840x2160 at 60 Hz (still no HDR), and
the same build and kit ran again while the laptop was in use, and the Metal wall's arm once more with
the laptop untouched. The two readings follow, 30 Hz first.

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
- **Display sleep**: both walls came back by themselves. The Metal wall came back soft (13-native-1p).

At 60 Hz:

- No sharper. No arm drew more than 1920x1080 onto the wall, and the web view's wall stepped to solver
  384 again.
- The default launch was still black, with or without the Metal wall. The app did not end by itself
  this time: the kit closed it after 47 and 50 s.
- The web view's wall: 72 paints a second, its page given 50 refreshes a second, 80% of the link's
  refreshes with a new frame (longest gap 63 ms). After a display sleep, back by itself with no click:
  115 to 126 paints, 60 refreshes, 99 to 100% filled.
- The Metal wall, first run: stood still for its whole count, another app's window over the show
  window (13-native-1u).
- The Metal wall, alone and untouched: 59 new frames presented a second of 118 sent over 60 s, about
  38 ms behind (70 on 30 Hz), no GPU error. It keeps up with the faster link.
- After a 20 s display sleep it was back by itself with a 1440x810 surface and 34 to 43 new frames a
  second (13-native-1p).

## Found

- **13-native-1p** (S, open): after a display sleep the page-fed Metal wall comes back smaller and
  stays so for at least 30 s: 960x540 from 1920x1080 on the 30 Hz link, 1440x810 on the 60 Hz one,
  where it then presented 34 to 43 new frames a second against 59 before. The sizes are 0.5 and 0.75
  of the old one, which reads like the page's quality steps taken while frames stalled and not taken
  back (inferred from the sizes, not read from the code). Part of 54r-0e's show after sleep. The
  plate-fed wall (13-native-1h, in its own pull request) reads its screen's size live; whether that
  also cures the page-fed one is unread.
- **13-native-1q** (S, open, read before 13-native-1h closes): the way back on the day, the page's
  plate with the web view's wall, steps itself to 1920x1080 and solver 384 on the 30 Hz link and on
  the 60 Hz one, so the link's rate is not the cause. What it is stepping down for is unread.
- **13-native-1r** (S, open): in both 30 Hz launches with a black wall the app ended by itself after 39
  to 45 s, exit 0 and nothing said; the two 60 Hz ones were still up when the kit closed them. The kit
  ran a debug build through `--check-eval`, so read a normal launch first; and read what a second
  normal launch draws (it may have had its own data folder).
- **13-native-1s** (S, open): with the projector plugged in, the sound output stays the laptop's
  speakers. Nothing in the app says where the sound goes or chooses it, so a show that means to play
  through the projector needs System Settings; the show-day card should say which is wanted.
- **13-native-1t** (S, open): the web view's wall has two states, about 72 paints a second and about
  120, and which one a show gets is not known. At 30 Hz it went from 72 to 118 after a cable pull; at
  60 Hz its page started at 50 refreshes a second with 80% of refreshes filled and ran at 60 with 99
  to 100% after a display sleep. The canvas and solver grid were not read again after the pull.
- **13-native-1u** (S, open): another app's window over the show window on the laptop froze the wall:
  no frame in 1,201 refreshes, the last one staying on the projector (seen once, page plate with the
  Metal wall). The same family as 13-native-6b-22, macOS starving a covered window.
- **13-native-3a-4** (S, open): in one launch of a dry run on the laptop's own screen the system sound
  tap said it was running and made no callback in about 80 s; the launch two minutes later made 6,926.
  In the 60 Hz run the web view's arm counted 0 too, cause not read.

## Notes

- **13-native-1h**: the comparison it asks for has its first half: the Metal wall beat the web view's
  on the page's plate at 30 Hz, and at 60 Hz it presented 59 new frames a second (above). The black
  wall at default settings is three faults, each in its own pull request: the helper cannot open the
  plate (13-native-6b-27), nothing gives the plate back when it cannot (13-native-6b-29), and nothing
  feeds the wall from the helper (this item). Still to read: the plate-fed wall, and true 4K.
- **13-native-6g-2**: the black wall at default settings is what this item is for. Check launches play
  the page's plate, so no check played what a performer's first launch plays.
- **54r-0e**: stays open. The cable half passed on the web view's wall at 30 Hz, and the link runs
  3840x2160 at 60 Hz on the new cord. Not reached: a real system sleep (the display was dark 9 s and
  keep-awake holds were up), a closed lid, the cable on the Metal wall, and HDR, which macOS still does
  not report. The display-sleep case fails on the Metal wall (13-native-1p). Recovery after real sleep
  and a closed lid gets its own piece of work once the plate-fed wall has merged. What it waits on is
  in docs/plan/needs/54r-0e-sleep-lid-mbp.md and 54r-0e-hdr-owner.md beside it.
- **50h-10**: a six-minute reading with the owner waiting at the laptop sat eighteenth in the maclock
  queue. A `--front` option is wanted. Do not rename or delete another job's ticket to jump the queue:
  its waiter makes it again and the head of the queue wedges.
