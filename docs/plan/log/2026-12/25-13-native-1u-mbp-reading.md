# 13-native-1u: the covered show read on the MacBook Pro's own screen; the freeze not reproduced

Ships: none

`npm run macshell -- --covered` was run twice on the MacBook Pro on 2026-12-25, under the Mac lock,
the laptop idle 8 to 10 hours: head f37cdad (the same tree as PR 2218's merge), macOS 27.3 (26C62),
the built-in 120 Hz screen only, no outside screen and so no `CHROMAGLASS_WALL`. The wall kept
drawing under another app's window in both arms both times, so no repair was written.

| Run (PT) | Checks | Page-fed wall under the 30 s cover: taken in, sent, new frames | Helper-fed wall under the cover: taken in, new frames | Clear baseline, page arm |
|---|---|---|---|---|
| 4:32 AM | 412 of 412 | 120.0/s, 119.9/s, 87.9/s | 119.2/s, 61.1/s (59.5 clear) | 74.3/s |
| 6:23 AM | 412 of 412 | 120.1/s, 119.9/s, 94.3/s | 119.4/s, 61.5/s (60.0 clear) | 78.8/s |

The page's sends held 119 to 121 in every second under the cover, and neither run had a GPU error.

The MacBook Air and the MacBook Pro have now both failed to reproduce it on one screen. The layout
where it was seen on 2026-12-24 (a 60 Hz projector as its own screen beside the 120 Hz laptop) has
not been read, and `docs/plan/needs/13-native-1u-covered-mbp.md` now asks for that alone.

## Found
- **13-native-1u-j** (S, Claude, open) on the MacBook Pro the page-fed wall's feed dips to about
  30 a second in seconds 4 to 8 of the CLEAR phase, before any cover, in both runs: taken in 120 119
  120 90 31 38 32 43, then 120 121 120 90 29 32 41 78, while the page's animation frames stayed about
  125 a second. The dip pulls the clear baseline to 74.3 and 78.8 a second, so the 80% bar under the
  cover is about 60 a second on a 120 Hz screen, looser than meant. The cause has not been read. The
  repair is a longer settle before the clear phase, or a baseline from the steady seconds, with no
  bar lowered.

## Notes
- **13-native-1u-a**: the MacBook Pro's own-screen reading is taken (above). Only the reading with
  the projector as its own screen is left.
