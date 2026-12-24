# 54i-13f: the native app writes the helper's sound timing in its results
Need: mac
Mac: mbp
Item: 54i-13f
Run: under maclock, `npm run enginehop` once (it makes the helper's bundle), then two runs in one hold of the lock: `npm run dawnplate -- --app` for 60 s with a track playing, for `laneAge` and `laneAnswers`; and the built app with `--from-page` and the Mac's sound as its source for 60 s, as 54i-13e's reading ran it but with no local patch, for `lane.fingers.tapAge` and `earHop` from the results file
Waits: `laneAnswers` counts up about once every five seconds, `laneAge` stays under 6 s, and `tapAge`'s median reads near the 52.8 ms of the 12-24 reading (docs/plan/log/2026-12/24-54i-13e-mbp-reading.md) with no local print added
Added: 2026-12-24

The cloud holds the word on both sides (`npm run enginehop` asks a real helper 20 times, `npm run
enginewire` reads the Swift for the ask and the three fields). What it cannot see is the packed
app asking its own helper while a show plays.

`npm run dawnplate -- --app` alone drives the helper with no page, so its `lane` holds no
`fingers` and no `tapAge` (the script's own comment says so): the first draft of this file asked
only for that run, and the sound timing needs the second. On 12-24 `npm run enginehop` ran on the
MacBook Pro at this change's head and passed (40 ok lines; 20 `lane` asks answered in 0.53 ms at
the median and 1.07 ms at the most, bar 2 ms); the two app runs were queued behind the day's
projector work and soaks and had not held the lock when this was written.
