# The MacBook Pro's readings of 2026-12-23: the first native soak fails on sound and memory, the page plate still slow with the screen on

Ships: none

Lane F of the move into the native app: take the owed MacBook Pro (Apple M5 Max, Metal) readings, run
the 3-hour native soak, and read Gate B. Three runs share one maclock queue on that Mac, so this log
carries what is in tonight and the rest follows in a short second log.

**Part 1, at `main` `fda70ed91`, 10:50 to 13:40 PT, with the lock screen up** (the lock flag set,
the screenshot showing the lock screen, so every rate paced by the screen is a smoke test): macshell
288 of 296; 6g's ten real quits all clean; film, desk film, record, HDR grab, display clock, caustics,
the guide and the core macshell, each appended to its need file. Two native readings repeat earlier
bugs: the helper still ends with code 11 in the page take and the HDR grab (13-native-9e, 6b-9), and
`--under-page` still writes no report (13-native-6b-14l).

**The soak, at `2e5ac5a` (the held native 1.3.3247), 14:10 to 17:12 PT, page plate with the stream
on to a local listener: `pass` false.** Two real FAILs: the stream's sound was silent for all 179
minutes (fixed after this cut by 13-native-9c-sound, `b5a99fc`), and memory grew 63% against a bar
of 25%. By process, the GPU process stayed flat near 1.1 GB while WebContent grew from 633 MB at
minute 40 to 1075 MB at minute 177, about 190 MB an hour, nearly all small untyped allocations (a heap
census found +8.3 M of about 27 B in 88 minutes; the typed classes explain under 9 MB). The leak has
its own thread; its next test, one look change a minute against none, waits in the same queue. The
soak's frame and gap FAILs were our own heap and vmmap probes (54r-1n-e). The owner held the release
on these two FAILs, so nothing was promoted.

**Part 2, with the screen truly on** (the lock flag absent, the power log's last display event "Display
is turned on" at 10:41, the desktop in the screenshot, `caffeinate -dimsu` all day): 6b-7a at 18:49 PT
read 0.7 fps on a 3.1 Hz refresh in 20 s and was still on "Starting the graphics" at 15 s, slower
than the locked run that morning (5.4 fps). The bead-list fix (`b655489`) is in that tree, so the slow
page plate (13-native-6b-22) is not the bead list alone. The rest of part 2 is queued.

**Gate B cannot be read with `npm run sameapp`** (13-native-6b-24).

**The Air** took the readings that need no native app, at `fda70ed91`, 13 of 19 before its disk
filled at 21:06 PT; each is appended to its need file. 25h-3 (areacords 35 of 35) and 38r-11 (rides
36 of 36) are answered, so `docs/plan/needs/25h-3-backcords-check.md` and
`docs/plan/needs/38r-11-rides-falloff-mac.md` are deleted.

Not taken: 13-native-6b-14d (the installed app on the MacBook Pro is the Electron build, with no
plate helper), 16a-stacks and 14s-2 (a person at the Mac).

## Found

- **13-native-6b-24** (S, open): `scripts/sameapp.mjs`, the 50i parity run of main against a branch,
  opens both in Playwright Chromium and has no native or Metal host, so it cannot answer Gate B
  (the native app on the Metal plate matching the web build). Give it a native host (the app's
  `--film-step` path or the helper's grab) before Gate B is read.
- **54r-1n-d** (S, open): nativesoak writes `page.json` only at the end and has no switch to run
  without the stream, so a soak shows nothing about the page until it ends, and a leak cannot be split
  between the plate and the stream in one run. Write the page rows each minute and add a stream-off
  switch.
- **54r-1n-e** (S, open): `heap` and `vmmap` on WebContent pause the page for seconds, and the soak
  reads that as frame and gap FAILs (minutes 75, 90 and 178 tonight). Say so in nativesoak's help and
  have the soak mark the minutes a probe ran, so a probe never fails a soak that should pass.
- **50h-10** (S, open): maclock is first in, first out with no priority, and film jobs left waiting by
  ended sessions hold their place, so a soak or a short reading waits hours behind them (eleven jobs
  tonight). Let a job name a priority, and drop a waiter whose parent process is gone.

## Notes

- **13-native-6b-22**: still slow after the bead-list fix, with the screen on (0.7 fps, 3.1 Hz, 6b-7a).
- **54r-1n**: the first native soak read `pass` false; rerun with no probes on the next native cut, at
  or after `b5a99fc` and the leak fix.
- **13-native-9f**: all three record takes now carry a stereo AAC track, so 9f looks fixed; keep it
  open until a take from the Record button is heard.
- **50c-2g**: the need's Run line now says `npm run film -- --worker` (`node scripts/film.mjs` cannot
  load the .ts imports).
- **19ak-67**: `npm run culprit -- --check "The press and its lift" --back 40` printed no line for
  the check, so there is no bisect from it; the Air's heldpress is 19 of 20, only the owed rim line.
