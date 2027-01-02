# 54r-1n-u: the three-hour show soak, judged on memory in use
Need: mac
Mac: mbp
Item: 54r-1n-u
Run: as soon as the laptop is on a charger of 90 W or more (`pmset -g batt` and the adapter's watts first: the show draws 52 to 92 W from the whole Mac, a 35 W supply lost about 1% of battery a minute and a 50 W one about 37% an hour, which is why the run of 2027-01-02 was held), on main at or after the merge of 54r-1n-s2m (before it the soak's own question stops the plate), the projector in or out for the whole run, `CG_DAWN_NODE` set to the dawn.node that `bash mac/dawn/build.sh` prints (`--metal` stops at once without it), under maclock with `--timeout 12600`: `npm run nativesoak -- --show --metal` (the Metal plate is the one a show draws with). Once more in the week of 01-10 on the build the rehearsal plays, if that build is a later one
Waits: the soak half of the native cut's gate (13-native-11). `pass` true in report.json, with a figure under "in use MB" every minute; the memory line's growth in use against 25%, and resident beside it. A minute shown as `--` fails the mark and names the process that could not be read
Added: 2026-12-26

Before the three hours, two or three minutes of the same soak show whether every one of the app's own
processes gives a figure: a short run fails its memory mark when a minute has none.

The short run also reads two things of 54r-1n-s2m: that the plate draws on with `?debug` set (71 to 75
frames and then none before it), and that the sound mark finds the helper's ear. Look in `app.log` if not.
