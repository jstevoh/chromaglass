# 13-native-11: the same three-hour soak fails its memory mark, mostly on memory already freed

Ships: none

4:21 to 7:23 AM PT on 12-26, the MacBook Pro, the same app and site files as the run before it (main
`1b152166c`), on power, the projector plugged in, no probes: `npm run nativesoak -- --show --minutes
180`, with the whole `footprint` table of the page and GPU processes saved every minute (362 tables).
**FAIL, on one mark: memory held, 2671 to 3605 MB, +35% against a bar of 25%.** Every other mark is ok:
slowest minute 58.6 fps, average 104.1, longest stall 0.826 s, 30 of 30 looks. The run the evening
before passed the same mark at +17% on the same files, so **one pass of this mark does not settle the
native cut's soak gate, and its newest reading is red**.

**Why the mark failed.** It adds up resident memory. That can include pages a process has freed and macOS has not yet taken
back; footprint leaves those out. Averages in MB, minutes 10 to 40, then the last 30:

| | resident | footprint | reclaimable |
|---|---|---|---|
| page | 595 to 742 | 592 to 671 (+13%) | 466 to 590 |
| GPU process | 1848 to 2626 | 1038 to 1094 (+5%) | 1443 to 2186 |
| the app itself | 200 to 207 | not sampled | not sampled |

The GPU process is 778 of the 934 MB rise, and its reclaimable memory grew by 743, of which 683 is in
`Malloc Small`. That freed memory is most of the failure is a reading of those two columns side by
side: `footprint` does not map resident memory one for one.

**What climbs in the page.** Dirty MB at single minutes:

| minute | 1 | 15 | 30 | 60 | 90 | 120 | 150 | 181 |
|---|---|---|---|---|---|---|---|---|
| graphics | 320 | 259 | 376 | 376 | 418 | 418 | 458 | 258 |
| WebKit Malloc | 162 | 166 | 171 | 186 | 189 | 201 | 201 | 205 |
| untagged | 12 | 16 | 19 | 27 | 30 | 35 | 39 | 44 |
| WebAssembly | 31 | 30 | 30 | 28 | 27 | 27 | 27 | 27 |
| compiled script | 18 | 22 | 22 | 22 | 22 | 22 | 22 | 22 |

The page's footprint by half hour was 571, 605, 644, 687, 705, 671: about 48 MB an hour on a line
through those six averages, just under the 50 that `54r-1n-n` asks for (84.8 the evening before,
fitted to every sample). WebKit Malloc is about 14 an hour from minute 15 (46.5 the evening before).

**Graphics memory comes and goes.** It jumped by +171 MB at minute 21, +188 over 73 to 74, +174 at
103 and +191 at 139, and came back each time: its lowest value in every half hour was 253 to 262,
and it ended at 258. The evening before's +171 at minute 162, which was not WebKit Malloc, is most
likely one of these. That is a match by size, not proof: that run saved no categories.

**The evening before's +79 MB of WebKit Malloc at minute 120 is still not explained.** It did not
happen again; the largest one-minute rise here was 11.7 MB.

**What had not come back by the end is small**: the page's untagged memory (12 to 44, about 10 an
hour and still rising), its WebKit Malloc (162 to 205, slowing), and the GPU process's `Malloc
Large` (0 to 112, uneven).

No change to the app is made: over a three-hour show these are tens of megabytes, and the tables name
the kind of memory, not what in the app holds it.

Need answered, file deleted: **54r-1n-n** (which kind climbs), as above.

## Found

- **54r-1n-w** (S, open, after the shows): the page's untagged memory rose about 10 MB an hour for
  three hours and had not levelled. Name what holds it, with allocation stacks in a run that is not
  meant to pass.

## Notes

- **54r-1n-u**: now measured both ways. On the same files the mark read +17% and then +35%, while page
  and GPU footprint together rose about 22% and then 8%: the mark passed the run that grew more and
  failed the run that grew less. Proposed: judge footprint at the same 25%, and print resident memory
  beside it. Both runs would pass, the first with little room. The app's own process was not sampled
  for footprint, so the soak has to read that too. This changes what a red check measures, so it
  waits for the owner's own answer; nothing in the check is changed here.
- **13-native-11**: stays open on that answer. The late graphics steps come back, so they are not a
  leak; the WebKit Malloc step was seen once in two runs.
