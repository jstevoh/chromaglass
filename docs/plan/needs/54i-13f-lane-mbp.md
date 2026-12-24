# 54i-13f: the native app writes the helper's sound timing in its results
Need: mac
Mac: mbp
Item: 54i-13f
Run: under maclock, `npm run enginehop` once (it makes the helper's bundle), then `npm run dawnplate -- --app` with the Mac's sound as the source and a track playing for 60 s; read `lane.fingers.tapAge`, `laneAge` and `laneAnswers` from the results file it prints
Waits: `laneAnswers` counts up about once every five seconds, `laneAge` stays under 6 s, and `tapAge`'s median reads near the 52.8 ms of the 12-24 reading (docs/plan/log/2026-12/24-54i-13e-mbp-reading.md) with no local print added
Added: 2026-12-24

The cloud holds the word on both sides (`npm run enginehop` asks a real helper 20 times, `npm run
enginewire` reads the Swift for the ask and the three fields). What it cannot see is the packed
app asking its own helper while a show plays.
