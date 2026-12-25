# 13-native-6b-14i-2, 13-native-7b: a film plays on through the take-back, and the engine's draw gate is graded against the link

Ships: 13-native-6b-14i-2, 13-native-7b-1

Four native items that need no Mac to write, taken together (wave 2, item I). Two became code,
two became readings a Mac owes, each with its need file. Nothing here was run on a Mac: a cloud
session cannot build the Swift app, so every Mac line below is written, held by a known-answer
test where it can be, and waiting in `docs/plan/needs/`.

**The film at the take-back (13-native-6b-14i-2, shipped).** When the helper goes away under a
show, the page takes the plate back by mounting a fresh `LiquidPlate` in the old one's place
(`key={engine}`). The fresh plate made its own engine state, so its film box was empty, and the
old plate's unmount stopped the film: the `<video>` was emptied and the show carried on without
it. `npm run metalpage` gains line 17b, which plays a film, forces the take-back and listens to
the element. Before, on main's `src`: "1 of 26 FAILED", "since the take-back 0 pause, 1 emptied,
0 loadstart; paused, no source, at 0.00 s then 0.00 s (before it 0.27 s); the new plate holds
another or none, kind none". After: "all 26 ok", "0 pause, 0 emptied, 0 loadstart; playing,
sourced, at 1.96 s then 2.36 s (before it 0.27 s); the new plate holds the same element, kind
file". The line deletes the old plate's debug hook before it fires the event and asks for a new
canvas, so "holds" is the new plate's word (a check-skeptic finding). The fix does not hand a file and a time to a new element, as the item suggested: a second
element would have to load and seek, and the wall would show the gap. The wrapper
(`LiquidVisualizer`) now owns a `FilmKeep`, the film's two boxes (`filmRef`, `filmEndedRef`), and
every plate it mounts is given them (`keptFilm` in `src/components/plateFilm.ts`), so the plate
mounted in another's place holds the very same element, still playing. Only the wrapper's own
unmount stops the film. `npm run enginestate` stays 19 of 19 (its pinned line, the state made
once by `useState(makeEngineState)`, is untouched). The phone shares this component, so the
phone's plate keeps a film through a remount the same way; there is no separate phone part.

**The draw gate on the Mac line (13-native-7b; the line and its grading ship as 13-native-7b-1,
the item stays open until its first Mac run).** `npm run dawnplate -- --app --page` opens the app
in page mode with `debug` in the helper's query, takes nine readings of the engine's draw gate
through the lane's `read` (`app.report().drawGate`: `refreshMs`, drawn and skipped by source, and
now `lastDraw`, `onceAnImage` and `stepRate`), and grades them in `scripts/dawnplate-gate.mjs`.
Two bars, as the item asks: the gate's refresh within 1% of the link's (the median of the nine
readings, since the gate's own figure is an eight-gap median at one instant), and none skipped as
a second frame in one refresh. The second bar is read this way, and it is this PR's reading, not
the owner's words: the gate turns frames down by rule when the link is faster than the image the
show wants (a 240 Hz link and a 60-step show draws one refresh in four), so the grade works out
how many turn-downs the rule itself accounts for and bars the rest, with a slack of the larger of
2 and 1% of the frames drawn.

One check-skeptic pass found four ways those two bars passed with nothing measured, and each is
now closed with a known answer. A show that has all but stopped answers with the gate's default,
a sixtieth of a second, which is a perfect refresh on a 60 Hz link: a run with under a quarter of
the link's refreshes offered between its first reading and its last is "not graded" (the real
gate offered a frame every 300 ms read exactly 16.667 ms nine times, and is refused). A gate
that never calls a 120 Hz screen once an image drew every refresh and left the skip count empty:
a third bar asks the gate's own word (`onceAnImage`) to agree with the rule in half the readings
or more. A frame handed twice in one refresh on a 60 Hz screen is drawn, not turned down: a
fourth bar counts the offers between the first reading and the last against the refreshes the
link made in that time (from `lastDraw`), with the same slack. And where the app passes
refreshes by, the rule's count has room second frames could hide in: the grade's text now says
how many (13-native-7b-2 is the count that closes it). A step rate that changes between readings
is "not graded" too, since the rule's count cannot be worked out across it.

`npm run dawnplategate` (new, node, in the `logic` shard) holds the grading with made frames,
twenty seeds a case: a steady link at 120, 240 and 60 Hz passes every bar 20 of 20 with 0 second
frames and 0 offers past the link's refreshes (first run at 120 Hz: 8.333 ms, 1114 drawn, 917
turned down of 2031, bar 12); the control, the view's clock with its scatter, fails on the
refresh 20 of 20 at 120 Hz (8.682 ms, 4.18% off, and on the gate's word too) and at 60 Hz
(17.863 ms, 7.18% off); a time handed 4 ms early at 120 Hz fails on second frames alone 20 of
20, at least 32 a run; one refresh in twelve handed twice at 60 Hz fails on the count of offers
alone 20 of 20, at least 73 past the link's refreshes a run (first run: 1168 offers in 1067
refreshes, bar 11), and the same runs without the doubles pass 20 of 20; each of the four bars
fails alone on known counts (30 second frames against a bar of 12, 49 offers past the link
against a bar of 48, the gate's word against the rule in 3 readings of 5); sixteen reads with
nothing in them are "not graded" rather than passed. Reading the gate once instead of nine times
misread 4 of 60 good runs on the refresh, which is why the line takes nine. The Mac line bars
the full grade and asks for more than one reading, and `--page` or `--sim` without `--app` is now
an error instead of a run that printed its other lines as if the gate had been graded.

**The 512² row (13-native-120d, a note and a need).** `--sim <edge>` on the same run pins the
show's grid through the page's `?sim=` and prints, unbarred, the engine's steps a second beside
the rate it was asking, the grid and scale its own status reports and the solver's milliseconds a
step (the helper's report gains a `solver` field for it).

**The minimised show (54n-11g, a note and a need).** No code: see Notes.

## Found
- **13-native-7b-1** (S, N): the Mac line for 13-native-7b written (`npm run dawnplate -- --app --page`) and its grading held by known answers in the cloud (`npm run dawnplategate`, node, `logic` shard). Shipped here; the first run on a Mac is 13-native-7b itself (`docs/plan/needs/13-native-7b-mbp.md`).
- **13-native-7b-2** (S, N, open): count second frames in the gate instead of bounding them from outside. The skip bar of 13-native-7b is a ceiling worked out from the link's rate and the step rate, so it loosens as the app passes refreshes by (a busy run at 120 Hz passed the skip bar 20 of 20 in `npm run dawnplategate` while 5 of 20 failed the refresh; the grade's text now names the room, 683 in that run's first seed). A counter in `src/lib/drawGate.ts` of offers turned down less than half a refresh after the last offer would make it a count; the bar then becomes "that counter is 0". Changes the gate's report, so the engine README in the same PR.
- **13-native-6b-14i-4** (S, open): what else the take-back's fresh plate drops. The film's two boxes are now kept; a poured video (`videoPourRef`) and the mark (`markRef`) are made by the same fresh state and were not measured here. Pour a video and lay a mark, force the take-back in `npm run metalpage`, and keep whichever is lost the way the film is kept (`FilmKeep`).
- **13-native-7b-3** (S, N, open): on a 60 Hz screen one clock alone is never turned down, so the skip bar cannot see scattered times there (the control at 60 Hz fails on the refresh only, 20 of 20, never on skips). A frame handed twice is now caught by the count of offers against the link's refreshes, but scatter that keeps the count is seen by the refresh bar alone. If the Mac's first run shows the refresh bar is too noisy on a 60 Hz link, the 60 Hz line needs its own measure, the spread of the gate's gaps, which the gate does not report today.

## Notes
- **13-native-7b**: stays open until `npm run dawnplate -- --app --page` has run on a Mac (need `13-native-7b-mbp.md`: the line, then its control with `--clock view`). The control's bar was set on made frames and is unmeasured on the real pipe; if the real view clock is steadier than the made one the control line will read red, and its bar does not move without the owner. At 120 Hz the made control's scattered times break the gate's image screen, so the gate draws nearly every refresh (1866 of 2031); the refresh bar and the once-an-image count catch that, the skip bar does not. The solver report's `stepRate` reads 60 before the governor exists while the gate's own is undefined, so the grade takes the gate's and says "not graded" without it, and also when it changes between readings: if the app's governor moves the step rate during the minute and a half the line reads, the run is no reading and is read again (the needs file says what to write down if it keeps happening).
- **13-native-6b-14i-2**: the fix is proved in Chromium (`npm run metalpage` 17b). The app's own take-back, on WebKit, is a Mac reading (need `13-native-6b-14i-2-mbp.md`). A `pause` event is not fired when an element is emptied, so the line counts `emptied` and reads `paused` and the source directly.
- **13-native-120d**: the item's numbers came from one hand run on the Air of the page's plate in the web view, by a scratch script that is not in the repository; a show now plays the helper's engine, so the repeat is `npm run dawnplate -- --app --page --sim 512`, twice (need `13-native-120d-mbp.md`). A pinned grid turns the governor off (`src/lib/governor.ts`), so "the governor sits lower in the app" can only be about the step rate; the line prints the rate asked beside the rate stepped, and says so in capitals if the engine's status reports a grid other than the one pinned. Nothing is barred until the row has been read twice.
- **54n-11g**: no Mac-free code is safe here. Row 2 already has its covered line and row 3's native promise its own (13-native-2c, a minimised show with a cast open) in `scripts/macshell-windows.mjs`; a minimised show's own page frames are a note on purpose, since `mac/Sources/ChromaGlassNative/KeepDrawing.swift` says nothing the app may do keeps a minimised page drawing. What is unmeasured is the Metal plate: its frame clock under a minimised show, and a Metal-fed wall under a minimised show. Both need a hide hook in the `--dawn-plate` run, in `DawnPlate.swift` and `ShowWindowCheck.swift`, which open PRs hold and which 13-native-6b-22c is about to split; write it after the split. Until then the reading is the whole `npm run macshell` on a Mac (need `54n-11g-mbp.md`).
