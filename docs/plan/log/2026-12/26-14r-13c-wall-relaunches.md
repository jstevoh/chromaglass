# 14r-13c: what the MacBook Pro's records say about the blank wall (2026-12-24, 1:08 PM Pacific)

Ships: 14r-13c

The owner wrote at 1:08 PM Pacific on 2026-12-24 that changing the lens seemed to blank the
projector, which then took a while to come back. 14r-13a guarded the two paths in the plate
that could do that; this is the other half, the read of that afternoon's records on the
MacBook Pro. It was a read only: nothing was launched, nothing was changed, and the Mac lock
was free.

No record names the cause. Between 1:04 and 1:12 PM there is no display sleep in the power
log, no crash report from the app that day, and no trace of a resolution or mirroring change;
the window server's and kernel's own lines for that hour had already aged out of the log store
a day later, so a mode change cannot be ruled out from them. The projector trials' logs do not
cover 1:00 to 1:15 PM (the first of them tested mirroring around noon).

What the records do show is the app being started and quit back to back. Film jobs launched the
native app fourteen times from 1:04:58 to 1:19:02 PM, each for 80 to 100 seconds at 2560 x 1440,
each a `--check-eval` launch that ended with exit 0: two films of one look until 1:07:40, then
a run of trial films. One copy quit at 1:07:39 and the next started at 1:07:40, so at 1:08 the
app on that Mac was twenty seconds into a fresh launch. A probe of the Dock and menu bar ran on
the built-in screen at 1:10:59 and 1:14:31, after the report.

The logs could not say whether those launches drew on the projector. The code can:
`mac/Sources/ChromaGlassShellCore/WallPermit.swift` records that before 13-native-1i (merged
2026-12-25, 1:48 AM Pacific) every launch put its projector window on the first outside screen
it found, a check's and a film's included, and that on 2026-12-24 every one of them drew on the
wall. So the wall that afternoon was being drawn by launches that quit and started again every
minute and a half: the window closes, the wall shows the desktop or nothing, and the next copy
takes some seconds to load and draw. That is a wall that blanks and takes a while to come back,
at the minute the owner reported it, and it needs no lens.

This is the best supported account, not a proof: nothing recorded what the wall showed, and
the display's own log for the hour is gone. The lens fix (14r-13a) stays as a guard on a real
path that this does not explain away. Since 13-native-1i a check's or a film's launch keeps off
an outside screen unless the command sets `CHROMAGLASS_WALL=1`, so in a build from main the
same afternoon would leave the wall alone (a mirrored projector still shows them, 13-native-1k).

## Found

- **14r-13f** (S, open): nothing the app writes says which screen each of its windows opened
  on, or when, so a day later a report about the wall could only be matched to launches by
  their start times. One line in the app's own log at each wall open and close (the screen's
  size and refresh, the time, whether the launch was a check's) would have settled this in a
  minute; the system's display log does not last a day.

## Notes

- **14r-13**: most likely the film jobs' relaunches on the wall and not the lens (above); that
  path is closed by 13-native-1i. Stays open until 14r-13b reads every Lens Type on the real
  wall.
- **14r-13b**: the wall test now needs `CHROMAGLASS_WALL=1` wherever a check's launch is used,
  and a build from main after 2026-12-25; the needs file says so.
