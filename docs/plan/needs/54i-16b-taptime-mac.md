# 54i-16b: tapTime derived context time against click host time on the MacBook Pro
Need: mac
Mac: mbp
Item: 54i-16b-mac
Run: the native Mac app with System audio on, a click track playing through the tap for 3 minutes
Waits: a reading on the MBP confirming `tapTimeOf(ctx)?.contextTimeOf(stamp.host)` lines up with the click's true host time within 2 ms over 3 minutes
Added: 2026-12-23

54i-16b ships the pure host-to-AudioContext clock mapper (`src/lib/tapTime.ts`, wired in
`src/lib/systemTap.ts` as `tapTimeOf`) and proves it in node with `npm run taptime` (60 s stream,
21.33 ms packet spacing, 0 to 40 ms arrival jitter, 0 to 2 ms `getOutputTimestamp` noise, ±50 ppm
skew, and skew/offset step recovery).

On the MBP, under maclock: run the native app with System audio enabled and a steady click track
playing through the system tap for at least 3 minutes (spanning multiple minute `hostToWallMs`
refits in `SystemSound.swift`). Sample `tapTimeOf(ctx)?.contextTimeOf(stamp.host)` beside each
click packet's host stamp and arrival time, and record the median, p95 and max disagreement (ms)
against the click's host time. Pass mark: derived context time stays within 2 ms of the click's
host time across the 3-minute run, with no jump at the minute refits.
