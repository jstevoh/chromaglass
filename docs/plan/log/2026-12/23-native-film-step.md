# A stepped film from the native app steps the page and runs at the helper's pace (13-native-film-1c, 1e, 1f)

Ships: 13-native-film-1c, 13-native-film-1e, 13-native-film-1f

`npm run nativefilm` put the Dawn helper's engine on a fixed show clock, one 1/fps tick a frame,
but in page mode the look is the page's: Evolve's drift, the look fades, the sequencer and the
glides run in the web view on the page's show clock (`src/lib/showClock.ts`), which stayed the
wall's. At the 12-23 MacBook Pro rate (3.7 frames a wall second) a four-second fade was a fifteenth
of a second of film. Now the app tells the page the film's rate when it opens (`stepped`) and steps
the page's clock to each frame before the helper draws it (`showStep`); the page ticks its timers
inside one `flushSync`, lays the ride, and answers (`src/components/plateMacStep.ts`, through
`macThread`). The look fades' back-look timer was a `setTimeout`; it is a one-shot `showInterval`.

1f: the app asked one frame a refresh of the page-mode wall (8.4 Hz on the MacBook Pro, while
`--app` holds about 119 fps). A stepped film shows nothing to anyone while it is made, so the next
frame is now asked the moment the last one was handed over (`stepAsk` in DawnPlate.swift, state in
`FilmStep.swift`); the refresh is only the fallback that frees a surface the wall held.

1e: `--film` played on an AVPlayer named by the display link's host time; in a stepped film its
frames are now read in order (`FilmSteps`, AVAssetReader into IOSurfaces) and named by the show
time of the frame they go under, looping as the player does.

`npm run macstep` (new, logic shard): the real macThread on a fake door with the real show clock.
60 steps fire a 250 ms interval 4 times and the 1 s one-shot once at frame 60; a step from 60 to
120 answers once at 120 with the interval at 8; the control (clock given back) answers -1 and fires
nothing, which is what the page did for the whole film before. The Swift half is read as text; its
speed and the film are the MacBook Pro's (docs/plan/needs/13-native-film-1-mbp.md).

## Found
- **13-native-film-1g** (S, Claude, open): the music's song position (`useMusicIntelligence.ts` `positionNow()`) reads `performance.now`, so a song show's cues in a stepped film follow the wall. Put it on `showNow()`.
- **13-native-film-1h** (S, Claude, open): plateWorker's readings interval (50 ms, `setInterval`) and its `now = () => performance.now()` stamp the page's readings by the wall in a stepped film; harmless to the picture, wrong for a reading taken from one.
- **13-native-film-1i** (S, Claude, open): the desk's own film beside the plate (FilmFollow) still follows the wall in a stepped film; only the plate's `--film` picture is stepped.
- **13-native-film-1j** (S, Claude, open): a press held on a pad (usePadHits) and App.tsx's ride flush throttle time themselves by the wall; a stepped film of a played show would hold them for wall time, not film time.
- **13-native-film-1f** The page's step answer is a round trip through the web view's main thread per frame; on the MacBook Pro that may be the new floor. The harness prints frames a wall second against the wall's Hz to read it.

## Notes
- **19ak-57** `npm run bubblelevel` moved from lab49 to lab21. #2191 (marangoniburst, 8.9 minutes) and #2209
  (halves, 9) each fitted lab49 alone and merged within the hour; together with bubblelevel they came to 20.9
  against 18, so `npm run checks` was red on main and on every PR. Now lab49 is 17.9 and lab21 15.6.
- **13-native-film-1b** The MacBook Pro rerun owed there is the same run this PR needs (`npm run nativefilm -- --seconds 10 --watch`), with the page's lines added.
- **13-native-film-1d** Sound is lane A's (thread "Stream and record from the Metal plate with sound"), not this PR.
- **13-native-film-1c** No phone version: this is a Mac filming tool. The one shared change, the look fades' timer on `showInterval`, behaves as the `setTimeout` it replaces on a live clock (web, phone, Mac).
