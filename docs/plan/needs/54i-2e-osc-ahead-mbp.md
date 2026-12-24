# 54i-2e, 54i-2f: a real OSC sender scheduling ahead, and a real pad's timestamp
Need: mac
Mac: mbp
Item: 54i-2e, 54i-2f
Run: npm run remotestamp; npm run timers
Waits: a reading on the MBP with a real OSC app that schedules ahead and a real game controller
Added: 2026-12-22

`npm run remotestamp` sends its own bundles to the real server, tagged by the harness's clock, so
it cannot say what a real sender does. On the MBP, point an OSC app that can send time-tagged
bundles (TouchOSC, Max or a DAW's OSC out) at the show server with a lead of 50–200 ms and log the
lead the server reads (`oscLeadOf`) for a minute. Two things to see: that a scheduled hit lands at
its time, and how far off "now" an app that tags every bundle with its own clock is (a sender a few
hundred ms fast is held by that much now, plan log 22-54i-2e-2f, 54i-2e-skew). Then with a
controller paired, log `Gamepad.timestamp` against `performance.now()` at each poll for a minute:
the age should sit between 0 and one poll (16 ms), and a pad whose timestamp never moves or runs
ahead of the page clock would be dropped by `trustStamp` and laid at the poll as before.

Reading 2026-12-24 on the MacBook Pro at `fda70ed91` (screen on: lock flag absent, display on, checked before the run; plan log `docs/plan/log/2026-12/24-late-mbp-air-readings.md`): `remotestamp` and `timers` 67 ok, 0 FAIL; no real OSC app or game controller was used, so the reading this need waits on is still owed.
