# Show mode's Do Not Disturb, proven on the MacBook Pro

Ships: none

**What was owed.** Show mode shipped with Night Shift and the hot corners proven on a real Mac and
Do Not Disturb only on pretend settings, because macOS lets no app set a Focus and the shortcut
that does it on the app's behalf was there in two older, numbered copies.

**What was done.** The two old copies were removed and the current shortcut added once, under its
exact name. Then `npm run macshell -- --showmode --over-focus` on 2026-12-25, 8:11 PM Pacific.

**What it measured.** 288 of 288, exit 0. The shortcut read no Focus before, Do Not Disturb with
Show mode on, and no Focus again after, both by the switch and after the app was killed outright.
Night Shift and the corners came back 0.2 s after the switch and 0.9 s after the kill.

The whole in-app run on the same Mac that morning (one screen) read 457 of 462. None of the five
FAILs is about Show mode, and each is one of macshell's standing ones: the Record take read as
0.0 s long, by the page and by ffprobe (291 frames); "Make it full screen" with one screen and on
the wall; and the rate with a copy running, 120.0 frames/s before and 99.1 during.

The app that carries Show mode, 1.3.3739, went live the same evening, before the rehearsal.

## Notes

- **13-native-1v** Do Not Disturb is proven when no Focus was on. Still unproven for real is Show
  mode taking over from another Focus and that one coming back: none was on during the run. The
  needs file `13-native-1v-quiet-mbp.md` now asks for only that.
