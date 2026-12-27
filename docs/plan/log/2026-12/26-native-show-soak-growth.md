# 13-native-11: the three-hour show soak passes, and the page's memory still climbs

Ships: none

8:18 to 11:20 PM PT on 12-25, the MacBook Pro, main `1b152166c`, on power, a 4K projector plugged
in, no probes: `npm run nativesoak -- --show --minutes 180`. **PASS, every mark that
show mode judges.** The item stays open all the same. It asks why the page's process grows, and in
this run it still grew faster than the 50 MB an hour that `54r-1n-n` asks for.

| mark | read |
|---|---|
| frames | 180 of 180 minutes at 27 fps or more; slowest minute 60.0, average 111.9 |
| longest stall | 0.585 s (bar 2 s); the median minute 0.509 s |
| sound at the plate's ear | every minute; 109 to 120 looks a minute moved, peak 16.6 to 84.9 |
| looks | 30 of 30 seen |
| own WebKit processes | found in all 179 judged minutes, none replaced |
| memory (resident, the app and its own WebKit processes) | 2241 to 2613 MB, +17% (bar 25%) |

`footprint` was read every two minutes beside it, 91 samples (MB, averages of each half hour):

| | 0-30 | 30-60 | 60-90 | 90-120 | 120-150 | 150-180 | MB an hour, whole run |
|---|---|---|---|---|---|---|---|
| page, footprint | 547 | 564 | 585 | 611 | 664 | 766 | 84.8 |
| page, WebKit Malloc | 151 | 165 | 171 | 182 | 261 | 258 | 46.5 |
| GPU process, footprint | 1052 | 1033 | 1072 | 1073 | 1123 | 1170 | 57.4 |

It is not a steady leak. Two steps carry most of the page's climb:

- WebKit Malloc rose 79 MB (185 to 264) at minutes 119 to 121, around the change from Ferro Paint to
  Classic, and never came back.
- The page's footprint rose 171 MB (674 to 845) at minutes 161 to 163, on Oil and Water. WebKit
  Malloc stood still at 258, so this is some other kind of memory. About 60 MB had gone by minute 177.

What either step is made of is not known: the samples held totals, not the table by category.

What the first ten minutes are made of is known. Two 24-minute runs on the same Mac at `43cd06b73`,
one of them with allocation stacks on, grew by about 72 MB of live blocks by minute 14 and then
stood level. The stacks end mostly in WebKit's cache of finished styles (`MatchedDeclarationsCache`)
and in compiled script; 0.4 MB was unreachable. That is a cache filling. No change to the app is
made here, because nothing read so far names a fault of ours to change.

Needs answered, files deleted:

- **54r-1n-s**: PASS as above. The 20-minute trial was there to set bars from a healthy run, and
  the per-minute numbers above serve for that.
- **54r-1n-s11**: the own-process mark was ok in every judged minute, the memory line named no
  replaced process, and the watcher had 0 blind looks in 10,871. The exit codes of `launchctl print`
  were not recorded.
- **54r-1n-g**: both readings are now in. The three-hour soak passes its memory mark with the stream
  marks printed as not judged. The 20-minute arm missed its bar as written (2.8 MB a look against 1,
  read 12-25). What is left of the growth is held by `54r-1n-n`'s file, which stays.

## Found

- **54r-1n-u** (S, open): `nativesoak`'s memory mark reads resident memory, and that can hide growth.
  In this run the page's footprint rose 38% between the mark's own two windows (555 to 766 MB) while
  the mark read +17% for everything together. Resident memory fell in all three processes at minute
  120, probably macOS compressing it (a guess). The soak should print each process's footprint beside
  the mark. Whether footprint is also judged, and at what bar, is the owner's call.
- **54r-1n-v** (S, open): Oil and Water, asked for at 721 s and due until 1081 s, was on the plate at
  901 s, but the rows at 961, 1021 and 1081 s say `classic`. The look mark passed, because it needs
  only one row with the right look. Find what put Classic back, and have the mark read every row.

## Notes

- **13-native-11**: the soak half of the native cut's gate is met with the stream off, which is how
  the 12-30 show runs. Growth with the stream on is not measured at this main (`54r-1n-mbp`). Next is
  the same soak with the whole `footprint` table saved every minute for the page and GPU processes,
  to name the two steps (`docs/plan/needs/54r-1n-n-nolava-mbp.md`).
- **13-native-11** Ruled out by earlier runs, not worth another: grid moves, uploads and readbacks
  being kept, the liquid ring in looks other than Lava Lamp, script objects being kept.
- **54r-1n-n**: 60 minutes read on 12-24 at `ba8e22293`, stream on: WebKit Malloc +38 MB an hour,
  footprint about +100. Three hours read here, stream off: Malloc 46.5, footprint 84.8. Malloc is
  under the bar over the whole run and over it (63.1) from minute 60; footprint is over it.
- **54r-1n-s4**: a healthy run's numbers for the bars are in the first table.
