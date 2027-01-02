# 54r-1n-s2a: the Metal soak asks the helper for its report, so the sound mark reads the helper's ear

Ships: 54r-1n-s2a

The first `--show --metal` run on the show Mac (3 minutes, main at 3d58be6, the laptop's own screen,
no projector; 13-native-11's trial before its three hours) failed one mark, sound: 119 looks of 119
found no level in every minute. The song was playing. Its own node peaked at 0.18 to 0.30 each minute,
the element ran (ready 4, not paused, not muted), the ear was on the song's live stream and its audio
clock ran. So the first reading was "the Metal helper is deaf", which would be a show fault.

It was not that, and it was not evidence either way. The sound mark reads `heard.volume` from the
page's debug state. On the Metal plate that state is the helper's answer to an ask
(`src/components/plateWorker.ts`), and the helper's engine makes a debug report only when its own
query has `debug`. Its query is `CG_HELPER_QUERY` (`scripts/dawnplate-host.mjs`), not the page's
`CHROMAGLASS_QUERY`; the soak set the page's and not the helper's. Every answer was null, and the
saved rows say so: `plate`, `gpuN`, `gridMoves` and `rung` are null beside the level in every row.

`--metal` now launches the helper with `CG_HELPER_QUERY=?debug` (`metalEnv` in
`scripts/nativesoakPage.mjs`), as `npm run sleepwake` and `npm run helperlives` already do, and never
with `lockstep`. The whole launch is one object now, made by `appEnv` in that file, a move of the
lines that built it in `nativesoak.mjs` with nothing else changed, so the test reads what the app
gets. The watch counts the looks that found no report at all (`heard.unread`) apart from the looks
whose report held no level, and the sound mark's words say which, so the next such run reads "found
no debug report to read, so they say nothing of the ear" instead of looking deaf. The mark's bar is
unchanged and nothing is let off: a run with no report still fails.

Checked in the cloud: `npm run nativesoakpage`, 123 lines (115 before). New: a Metal stand-in whose
debug state answers null fails the sound mark with every look counted unread; a report with no level
fails with none unread; only the first is told its looks found no report; a helper that reports what
it hears passes; the launch's query reads as `debug` the way the host reads it, without `lockstep`,
`steps` or `sim`, whatever query the shell held; what the launch takes out of the shell stays out;
and the host still takes its query from `CG_HELPER_QUERY`.

The reviewing pass found a fault in the first writing of this change: the unread count sat between
the watch's no-level test and its `else`, so a level followed by a missing one counted as a level
that moved, and a page with one stuck level missing at every other look passed the sound mark (60 of
120 looks "moved"; 0 on main). It is fixed, and a stand-in of that page now fails the mark with
nothing moved; with the fault put back, that line fails.

On the Mac: see Notes. The trial with this change, and the three hours after it, are 13-native-11's
reading (`docs/plan/needs/54r-1n-u-mbp.md`).

## Found

- **54r-1n-s2i** (S, Claude, open) what the helper's debug switch costs is not measured. With it the
  helper builds its GPU pass list ten times a second and its whole report twice a second, which a
  show's helper never does; the page plate's soak has always paid the same on the page. If the trial
  reads a lower pace with it on, the watch should ask for the level alone (`{ what: 'debug', key:
  'heard' }` still builds the report; the ear's state on the app's `plate-minute` answer would not).
- **54r-1n-s2j** (S, Claude, open) a failed soak leaves no log to read: the app's and the helper's
  output is kept in memory and dropped, so the trial's folder held no line about sound. Save the
  app's output beside `minutes.jsonl`.
- **54r-1n-s2k** (S, Claude, open) the soak saves only the total in use each minute, not each
  process's figure, so a failed memory mark cannot say which process grew. The trial read them with
  a sampler outside the repository (`ps` and `footprint` once a minute, nothing that pauses the app).
- **54r-1n-s2l** (S, Mac, open) pace has little room on the laptop's own screen: 73.2, 60.5, 70.2 and
  54.7 fps in the trial's four minutes against a bar of 54. 13-native-6b-22 is the work on it.

## Notes

- **13-native-11**: the 3 minute `--show --metal` trial at 3d58be6 passed every mark but sound: the
  Metal plate every minute, no outside probe, longest judged gap 0.18 s, a figure for every process
  every minute, nothing replaced. In use, minute 1 to minute 4 (resident beside): the Metal helper
  1683 to 1520 MB (872 to 887), the page 358 to 300 (362 to 374), the app 317 to 319 (121 to 124),
  WebKit's GPU process 243 to 238 (109 to 106), networking 15 to 15 (33 to 33); the soak's total 2662
  to 2424 (1575 to 1601). The helper is about 63% of the total. Too short to judge growth.
- **54r-1n-u**: `--metal` stops at once unless `CG_DAWN_NODE` names the Dawn build, and the show draws
  72 to 92 W from the whole Mac: on a 35 W supply the battery fell about 1% a minute, so three hours
  need the full-size charger. Both are in the needs file now, with `--show --metal` as the command.
