# The show Mac's desktop was logged out by macOS: what the reports say, and what show day does about it

Ships: none

Reported on 2026-12-25: on the MacBook Pro, the show rig, macOS's window server stopped answering at
7:17 AM Pacific and its watchdog killed it. That logs the desktop out and closes every app, and nothing
came back until somebody logged in at 10:55 AM, 3 h 38 min later. A show playing then would have gone
dark and stayed dark. The native app had been launched for films until 7:15 AM, so the question was
whether the app, its helper, the Metal plate or wall, a capture tool or the projector link hung it.

Nothing in the app changed. This is a reading of the Mac's own reports and logs, all read only.

What the reports say:

- **One kill, the only one this Mac holds.** `WindowServer-2026-12-25-071725.ips` and its
  `userspace_watchdog_timeout` spin report are the only window-server reports in the folder. The reason
  is the watchdog's: "40 seconds since last successful checkin, 77426 total successful checkins since
  800416 seconds ago" (9 days 6 hours up). No crash, panic, GPU, memory-pressure or capture report from
  any process stands beside it between 6:30 and 7:30 AM.
- **The window server was idle, not stuck in a call.** All 25 of its threads were waiting. The main
  thread sat in its service loop's message receive in 12 samples of 12, with 0.019 s of CPU. No thread
  was in Metal, the GPU driver, a surface, a hotplug or a screen capture. Its display thread had last run
  31.4 s before the report (about 7:16:44) and the report gives the display's state as off. Its
  footprint was 949 MB; the one that replaced it holds 275 MB after five hours. Memory was not short
  (about 4.2 GB free, no swap) and the thermal state was nominal.
- **The app was not running.** The six films of that morning (`appfilm.mjs` at 2560x1440) started and
  ended the app by itself at 7:11:05, 7:12:38 and 7:14:13, and the last copy exited at 7:15:18, 127 s
  before the kill. The spin report names no app process, no helper, no capture tool. What ran were a
  headless lab and short file transcodes, none of which draws on the display. No projector was attached
  when the Mac was read afterwards, and the log has no hotplug, lid or display-change line that morning.
- **It was not a display sleep.** The power log has no "Display is turned off" on 2026-12-25 at all, and
  a keep-awake hold had kept the display from sleeping since 2026-12-23. The week before holds 49
  display offs, 16 of them on 2026-12-24, each back on within a minute and none with a report. So the
  display stopped under the window server without the power manager asking. The only display lines after
  the last app exit are the brightness service's (one "Disabling SBIM" at 7:15:33), then silence from
  the kernel and the power manager until the kill.

So what hung it is not proven, and nothing of ours was on the screen when it happened. What ties it to
the app is timing alone: the display's thread stopped 86 s after the sixth start and exit of the app in
four minutes. A window server nine days old and 949 MB large, after a week of films and labs, is the
other thing that was true that morning and is not true after a restart. Reports from other people with
the same watchdog line and the display given as off exist for several macOS versions, without a cause.

For a show this reads as: unlikely in any one evening (one kill in the life of this Mac, with the app
not running), and costly if it comes (the wall goes dark until a person logs in and starts the show
again). Show day therefore restarts the Mac before the doors and keeps films, labs and the check queue
off the show Mac while the show plays (docs/plan/needs/54r-0f-restart-before-show-mbp.md).

## Found

- **54r-0f** (S, Claude with the owner, open) the show Mac's desktop is not logged out under a show:
  on 2026-12-25 macOS's window server was killed by its watchdog (idle, the display off without a sleep,
  9 days up, 949 MB), which closed every app for 3 h 38 min. Cause not proven; the app was not running.
  Show day restarts the Mac beforehand and runs nothing else on it. Closes when the rule is on the
  show-day card and the rehearsals pass with no second report.
  - **54r-0f-2** (S, open, not built) a login brings the show back by itself: the native app starts at
    login and reopens the last show and its wall, so a logged-out desktop costs one password and not a
    set-up in the dark.
  - **54r-0f-3** (S, open) the morning again, watched: six starts and exits of the app at 2560x1440
    beside a lab and transcodes, reading the window server's footprint before and after and the report
    folder at the end. With the owner at the laptop, because a kill logs the desktop out and stops every
    job on the Mac. Worth it only if a second report appears.

## Notes

- **54r-0e**: a display off is not what did this. 49 offs in the week before, 16 on 2026-12-24 with a
  keep-awake hold standing, all came back and none left a report.
