# 13-native-11: the soak's own question stopped the picture it was watching

Ships: 54r-1n-s2j, 54r-1n-s2m

The trial before the Metal plate's three hours came back blank twice on the show Mac (2:45 and
4:31 AM Pacific, main at `cb2ef861`): 75 frames in the first three seconds and then none, with the
page, the sound and the app all well. The same trial the evening before had drawn for four minutes.
The one difference that mattered was #2727, which gave the helper `?debug` so the soak could read its
ear. The older commit with `?debug` froze too, at 71 frames.

What it was. The soak asks for the engine's whole debug report twice a second. That report hands the
solvers over by reference, with every array the processor side keeps. A browser clones those. The
helper writes them as JSON, which has no typed arrays, so each cell became a named field. One answer
was **103,339,219 characters** at a 512 grid in the cloud (100.9 MB on the Mac), 98% of it the solvers.
Then the app made it worse: for every 64 KB that came off the pipe it looked for a newline through all
it held, from the start. The lines that say a frame is drawn were queued behind, so the app stopped
asking for frames. A show never asks for the report, so no show has met this.

What changed.

- `scripts/dawnplate-wire.mjs` writes the helper's lines. In a debug answer an array of numbers longer
  than 256 crosses as its kind and its length. Nothing read those cells through the helper; the checks that
  read a solver's arrays drive a browser, where nothing changes.
- The app's reader is `LineReader` (`mac/Sources/ChromaGlassShellCore/LineReader.swift`), which looks
  only through what just came.
- `npm run nativesoak` keeps what the app and its helper printed as `app.log` (54r-1n-s2j). The blank
  trials had said what was wrong and the soak had thrown it away.

| | before | after |
|---|---|---|
| The whole report on the pipe, the real helper (`enginehelper -- --report-only`) | 103,339,219 characters | 260,625 to 265,300, three runs |
| A made answer with two 512 by 512 grids and 80,000 plain numbers in it (`--lane-only`) | 8,956,755 | 6,244 |
| One 8 MB line read by the app's core, debug build in the cloud (`macshell -- --core`) | 20.70 s | 0.32 s |

The first writing cut typed arrays alone and its own check went red on the fourth run, at 3,394,250
characters: while a look's seeds are owed, the lay keeps every number it drew, 81,133 for Classic, in a
plain list that is in the report twice. It is there on some frames only. Long plain lists of numbers are
cut now too.

`reportRun` asks the real helper as the soak does and wants the report whole otherwise (48 keys, the
ear and the frame count among them), the solvers still named in it, and frames drawn after it.
`macshell`'s three new lines cut the same text at 60 sizes of piece, time the old loop beside the new
on the same bytes, and hold the app's source to the reader. `scripts/mutants.json` holds the fault as
`debug-report-cell-by-cell`.

**The trial, with `?debug` taken out by hand** (4:39 to 4:43 AM Pacific, `cb2ef861`, the laptop's own
screen): it drew throughout. Pace by minute 82.9 (the warm-up), 64.9, 69.7 and 104.2 fps against 54;
longest stall 0.061 s. Memory in use, minute 1 to 4: helper 1593 to 1503 MB, page 260 to 276, app 316
to 317, WebKit's GPU process 238 to 235. Four minutes judge no growth. The sound mark failed, as it
must with no report to read.

**The three hours did not run.** The laptop was on a 50 W charger and the show draws 52 to 80 W, so the
battery fell about 37% an hour and would have ended the run early. It waits for 90 W or more
(`docs/plan/needs/54r-1n-u-mbp.md`).

Not run: this fix on the Mac. The app target builds only there, and the next trial is its reading.

## Found

- **54r-1n-s2m** (S, Claude, done here) the helper's debug report crossed the app's pipe cell by cell,
  100 MB a time, and the plate stood still while anything asked for it.

## Notes

- **13-native-11**: stays open for the three hours, which wait for a stronger charger. The trial above
  is a second short one that draws well; neither says anything of growth.
- **54r-1n-s2i**: the cost of the debug switch was far more than pace, and most of it is gone. What is
  left (the pass list ten times a second, a report of about 240 thousand characters twice) is still
  not measured; the next trial's pace beside the two above reads it.
- **54r-1n-s2k**: still open. The per-process figures above came from the sampler outside the repository.
