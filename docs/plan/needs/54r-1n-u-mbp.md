# 54r-1n-u: the three-hour show soak, judged on memory in use
Need: mac
Mac: mbp
Item: 54r-1n-u
Run: once the rehearsal's build is chosen and its own checks on that Mac are done, with this PR's soak script and that build's app and site, on power, the projector in or out for the whole run, under maclock with `--timeout 12600`: `npm run nativesoak -- --show`. Before 12-30
Waits: the soak half of the native cut's gate (13-native-11). `pass` true in report.json, with a figure under "in use MB" every minute; the memory line's growth in use against 25%, and resident beside it. A minute shown as `--` fails the mark and names the process that could not be read
Added: 2026-12-26

Before the three hours, two or three minutes of the same soak show whether every one of the app's own
processes gives a figure: a short run fails its memory mark when a minute has none.
