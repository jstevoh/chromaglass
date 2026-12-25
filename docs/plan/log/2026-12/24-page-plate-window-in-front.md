# 13-native-6b-22: the page-driven plate was slow because its window sat covered

Ships: 13-native-6b-22, 13-native-6b-14l

Every `--from-page` plate run on the MacBook Pro drew about four frames a second at a refresh it
read as 7 Hz, where a run without the page drew 119 at 120 Hz (`24-mbp-readings.md`). The lock
screen had been ruled out, the bead list (13-native-6b-23) had been fixed and changed nothing, and
the lead was that WebKit slows a page whose web view counts as covered. The page was never the slow
part.

**Which path a show plays.** This was the first question, because the shows are live on a
projector. A normal launch does not take the two-window path those runs measured. Since
13-native-6g it plays the helper's plate under the page by default (`PlateByMetalChoice` in
`PlateChoice.swift`: page, under and chosen all true), in a debug build from the repository and in
a signed app that carries the helper. `--from-page` alone is a debug arrangement: the show's window
with the page in it, and a second window of the plate's own. So the four frames a second were never
the show's rate. What the show's own path does on the MacBook Pro is the last part of this entry,
and it is worse news than a slow plate.

**The cause.** With the page, the app opens two windows. The plate's own window was made at the
normal level, the show's window was then brought in front as the key window, and at their default
frames the show's (1440 x 858 at 36, 90) wholly covers the plate's (512 x 540 at 80, 170). macOS all
but stops the display link of a layer in a window nothing can see, and the wall's display link is
the plate's clock (13-native-7), so the helper was asked for a frame only when a refresh arrived.
Without the page there is one window and it already floated, which is why that run always read 119.

**The test, one variable.** `--plate-behind` keeps the old placement and the default now floats the
plate's window in page mode as well. Both arms ran on the MacBook Pro from one build at `22bf706`,
under the job lock, on the built-in 120 Hz display with the screen on, 20 s each, and the report
now carries each window's level and whether it is occluded:

| run | plate's window | frames drawn | a second | refresh |
| --- | --- | --- | --- | --- |
| covered | level 0, occluded | 24 | 1.2 | 2.8 Hz |
| covered, 40 s in | level 0, occluded | 35 | 0.9 | 1.7 Hz |
| covered, second launch | level 0, occluded | 18 | 0.9 | 1.5 Hz |
| floated | level 3, not occluded | 2366 | 118.3 | 120.0 Hz |
| floated, 40 s in | level 3, not occluded | 4762 | 119.0 | 120.0 Hz |
| floated, second launch | level 3, not occluded | 2104 | 105.2 | 120.0 Hz |
| no page (control) | level 3, not occluded | 2371 | 118.5 | 120.0 Hz |

The bar was 100 frames a second from a `--from-page` run with the before printed beside it, and
all three floated readings clear it. The page asked for the same work in both arms (512 asks in 20 s
covered, 515 floated), so its timers were not throttled and the WebKit lead is ruled out. The new
`refreshArrivals` block shows what a covered window's display link does: 52 of 55 gaps were under
12 ms, and three gaps of over 50 ms held 9.1 of the 20 seconds, the longest 6.8 s (11.8 s in the
40 s report). It fires in short bursts and then stops for seconds, which is why the rate read 4.5
one night and 1 the next.

**What 118 does not mean.** `framesPerSecond` is what the helper drew, the same measure as the four
frames a second before. The wall's own count is lower: floated with the page it presented 1252 of
2366 frames, 63 new pictures a second, and 1503 of 2104 in the second launch, 75 a second, where
the run without the page presented 1980 of 2371, 99 a second. The rest were replaced by a newer
frame before a refresh showed them. That is 13-native-6b-22b below, and it is not fixed here.

**The report that was never written (13-native-6b-14l).** A page-driven run wrote its report only
once the helper's engine had said `ready`, so a run whose engine never started left nothing at all,
and with the screen on that is what `--under-page` did. A page-driven run now writes
`<out>-waiting.json` every `--seconds` until the engine begins, naming what it waits for, with the
launch's stages by time, the message counts both ways, the errors and the windows. On the MacBook
Pro it says: page open and its first rectangle at 0.66 s, the engine opened at 0.66 s, and the
helper's fault at 1.90 s, "importIOSurface: no IOSurface 280 (made without kIOSurfaceIsGlobal?)" at
`openSurfaces` in `scripts/dawnplate-host.mjs`, with 1326 x 684 surfaces. The helper stays alive
after it, the wall receives nothing, and 30 s in the stage still shows the intro, "Starting the
graphics · 0 s", with no liquid. So the launch does not stop before the plate and the report was
never the broken part: the engine faults at open.

**What that means for a show.** The report a normal launch left on the same Mac earlier that day
carries the same fault at the same surface size with no frames drawn, so this is the show's own
path failing to start on the MacBook Pro at the debug window's size. Whether a full-screen window
on the projector faults too has not been read. The fault belongs to the helper-crash work
(13-native-6b-25 and its thread), which has since named it 13-native-6b-27 and merged a fix
(`24-plate-surfaces-held.md`); it is not fixed here. What is new is 13-native-6b-29: nothing
falls back. The app gives the plate back to the page only when the helper's process ends, the page
only logs a fault, and this helper faults and lives, so the show sits on the intro.

## Found

- **13-native-6b-22b** (S, open): page-driven and floated, the wall presents about half of the
  frames the helper draws: 1252 of 2366 in 20 s (63 new pictures a second) and 1503 of 2104 (75),
  where a run without the page presents 1980 of 2371 (99). All three draw at 105 to 119 a second on
  a 120 Hz refresh with no pool-full count, so frames arrive in pairs and one of each pair is
  replaced before a refresh shows it. Find why the page's presence bunches them (the main thread
  carries the page's messages and the tick's asks) and whether the plate under the page does the
  same; the bar is the no-page run's 99 a second or better. Motion at 63 pictures a second is what
  an audience would see.
- **13-native-6b-28** (S, open): in every two-window run the show window's stage still read
  "Starting the graphics · 0 s" 22 to 26 s after launch, the floated runs included, where the
  plate's own window was drawing at 118 a second. The count never moved off 0 s either. Find whether
  the page hears the helper's `ready` in this arrangement, and read the same thing under the page
  once the helper opens there: an intro left over the stage would cover the plate.
- **13-native-6b-29** (S, open, show-critical): a helper fault at open is not a refusal. `refuse()`
  is called only when the helper's process ends with a status (`DawnPlate.swift`), when it does not
  start, or when the Mac has no wall (`AppDelegate.swift`); a `fault` line is appended to the
  report's errors and passed to the page, where `plateWorker.ts` logs it. The helper's message
  handler catches the throw and carries on (`dawnplate-host.mjs`), so the app waits for a `ready`
  that never comes and the stage shows the intro for the rest of the launch. A fault before the
  engine's first `ready` should take the plate back the way a helper exit does, so the page draws
  the plate itself, and say so on the page.

- **13-native-6b-22c** (S, done in PR 2161): `DawnPlate.swift` was at the repository's limit for
  one file. Main's own additions had brought it to 96,831 bytes by 2026-12-24, and with this
  PR's readings written inside it the merged file was 105,808, over the 100 KB (102,400 bytes)
  that `npm run sizes` allows. The readings' types moved to `DawnPlateReadings.swift` beside it,
  which left the file at 101,795 bytes: 605 bytes of room. The next PR that added to it did turn
  sizes red here: with PR 2111 in, main's file was 100,006 bytes and this PR's merge of it
  105,308. The file was then split as a pure move in a PR of its own (PR 2161, its log is
  `2026-12/25-dawnplate-split.md`), which this PR waited for.

- **13-native-6b-22d** (S, open): `npm run quick` reaches no check from a change to the app's
  Swift files (its dry run lists them as "read by no check traced"), though
  `npm run macshell -- --core` pins lines of `DawnPlate.swift` and `MetalProjector.swift` by
  their text. So a Swift change that breaks a pin goes red only in CI, after its queue, as this
  PR's did. The pins need no Swift to read: let quick reach them from a Swift change, apart from
  the build that the same check stops at where Swift is missing.

## Notes

- **13-native-6b-22**: cause found and fixed in the debug arrangement; the rate is kept by
  `docs/plan/needs/13-native-6b-22-page-plate-rate-mbp.md`, because no Mac check script reads a
  page-driven rate. The show's own path gets its rate from
  `docs/plan/needs/13-native-6b-22-under-page-rate-mbp.md` once the helper opens there. The older
  need `13-native-6b-22-bead-list-mbp.md` asked for the page-driven rate after the bead-list fix; it
  is answered above (no bead-list error, and the pace was the covered window) and deleted. The
  covered window's rate is not stable: 4.2 to 4.5 frames a second on 12-23 night and 0.9 to 1.2 on
  12-24, same Mac, same display. It is whatever the stalled display link happens to give, so no
  reading of a covered window is worth comparing with another.
- **13-native-6b-14l**: the run now writes a report that says which, so the item ships. What it
  was to unblock is still unread: 6c, 6c-2 and 6b-14 have no reading on the MacBook Pro, because
  the engine faults at open. Their runs now leave a waiting report naming the fault, and their
  needs files say what they wait on.
- **13-native-6b-7a**: the wall's rate with the plate's window in front is read (118.3 drawn, 62.6
  presented a second at 120 Hz). The fader half of that need was not exercised and stays open.
- **13-native-film-1**: the film thread's "page-mode wall" (stepped films at 7 to 8 Hz on the
  MacBook Pro) is this covered window. `scripts/nativefilm.mjs` films in the two-window arrangement,
  so its takes should lift with this change; that thread has been told.
- **13-native-6b-25**: the MacBook Pro's fault at open is at the same 1326 px width as the Air's
  helper abort, with a different message (no IOSurface by that id, where the Air's was the row
  alignment). Whether they share a cause is that thread's to find. One lead, not verified: the page
  sends a second rectangle before the helper has read `open`, so the surfaces are made again and
  the first set released.
- **13-native-6b-22**: after main was brought in, `DawnPlate.swift` was 105,808 bytes (main's
  own was 96,831), over the 100 KB limit of `npm run sizes`. What this PR added and could stand
  alone (the start's stages, the refresh arrivals, the windows' state) is now three free types in
  `DawnPlateReadings.swift` (6,143 bytes), handed what they read the way `PackedPlateHelper` is.
  `DawnPlate.swift` is 101,795 bytes and keeps where each is touched; nothing of main's changed,
  and enginewire's two seams read the same text as before the move (138 of 138).
- **13-native-6b-22**: `Measure · logic` went red on this PR once main had its plate clock
  pins: `npm run macshell -- --core` holds the wall refresh's hop onto the plate's queue to its
  exact text (`scripts/macshell-platewall.mjs`), and the refresh arrival reading sat inside that
  closure. The reading now takes a hop of its own ahead of the tick's on the same serial queue,
  so the order holds and the pinned text is back. That check's 14 text pins, read alone on this
  tree: 14 of 14 (13 of 14 with the one closure put back, failing the line CI failed). The whole
  check stops where Swift is missing, as in the cloud, so its first full run here is CI's.
- **13-native-6b-22**: main was brought in twice more. PR 2111's open-fault flag met this PR's
  readings on the same lines (both kept), and PR 2161's split took main's `DawnPlate.swift` to
  88,523 bytes. With this PR's part (5,302 bytes) it is 93,825, 8,575 under the limit:
  `npm run sizes` passes, enginewire reads 139 of 139 and its two seams read the same text.
