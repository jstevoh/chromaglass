# 54r-1n-u: the three-hour show soak, judged on memory in use
Need: mac
Mac: mbp
Item: 54r-1n-u
Run: in the week of 01-10 (the owner set rehearsals aside until about then, 12-26), once the build the next rehearsal will play is chosen, with main's soak script and that build's app and site, on power, the projector in or out for the whole run, under maclock with `--timeout 12600`: `npm run nativesoak -- --show`. Finish before that rehearsal
Waits: the soak half of the native cut's gate (13-native-11). `pass` true in report.json, with a figure under "in use MB" every minute; the memory line's growth in use against 25%, and resident beside it. A minute shown as `--` fails the mark and names the process that could not be read
Added: 2026-12-26

Before the three hours, two or three minutes of the same soak show whether every one of the app's own
processes gives a figure: a short run fails its memory mark when a minute has none.
