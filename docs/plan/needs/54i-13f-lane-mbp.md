# 54i-13f: a clean sound-age reading from the native app's own results
Need: mac
Mac: mbp
Item: 54i-13f
Run: under maclock, `npm run enginehop` once (it makes the helper's bundle), then the built app with `--from-page` and the Mac's sound as its source for 60 s with a track playing, as 54i-13e's reading ran it but with no local patch; read `lane.fingers.tapAge` and `earHop` from the results file about every 20 s
Waits: the helper lives the whole 60 s, and `tapAge`'s median stays near the 46.9 ms of the 12-24 afternoon window (52.8 ms in docs/plan/log/2026-12/24-54i-13e-mbp-reading.md) from the first settled sample to the last
Added: 2026-12-24

Answered on 12-24 (docs/plan/log/2026-12/24-54i-13f-lane-and-stalls.md): the packed app asks its
helper every five seconds and writes the answer (`laneAnswers` 12 in 60 s, `laneAge` 4.98 s, with
no page), and with the page driving it the results carry `lane.fingers` with no local print (a
steady window at a median of 46.9 ms, n 2000).

Still owed: that reading was not clean. The helper ended with code 11 (13-native-9e) in both
page-driven runs, 65 s and 15 s in, and `tapAge` climbed to a median of 78.9 ms and a p95 of 287 ms
in the seconds before the first, with the owner playing music through a USB interface on the same
Mac. One run the helper lives through, on a quiet Mac, says whether the 46.9 ms holds for a minute.
`npm run dawnplate -- --app` cannot give it: it drives the helper with no page, so its `lane` holds
no `fingers`. This waits on 13-native-9e as much as on the lock.
