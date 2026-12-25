# 50d-5b-1, 50d-5b-2: a fader's ride and a removed setting cross the engine's seam

Ships: 50d-5b-1, 50d-5b-2

**What was wrong.** Two things about settings did not cross to an engine that lives off the page
(the web worker, the Mac app's helper) the way they reach the page's own plate.
The fader's ride (50d-5b-1): the page's plate reads the ride as a function every frame, so a
fader's write is on the plate at the next step. A function cannot cross, so the worker's page
laid the ride once per animation frame and sent what changed. A write therefore waited for the
page's next frame (a mean of half a frame, up to a whole one), was stamped with the frame's time
and not the hand's, and never left at all while the page's frames were stopped (a hidden tab, a
page that is busy). With Input Delay it was worse: React's own flush of the same write sent the
desk's settings patch ahead of the held overlay, so the engine drew the new value about 37 ms
before its time and then stepped back at the page's next frame. And in the gap between React's
render and its patch, when the props already hold the new settings and the engine still the
old, a frame laid the ride over the props, found nothing to say, sent an empty overlay and the
plate stepped back to the old value until the patch landed.
A removed setting (50d-5b-2): the desk's patch wrote `undefined` for a key the new settings no
longer have. `postMessage` keeps an `undefined`; JSON, the codec of the Mac helper's lines,
drops it, so on that path the engine would keep the old value. No look or default takes a
top-level setting away today (every optional key is in the defaults), so this closes a hole in
the wire's rule and is not a bug anyone could see.

**What changed.** The ride (`src/lib/ride.ts`) tells whoever listens when a write is made and
when it comes due (`news`, handed with the desk's and the wall's ride by `useWallLook`). The
page's worker plate makes a sender per open (`src/components/plateRide.ts`, `makeRideSender`):
a write is laid and posted inside the call that made it, stamped with the hand's time; a held
write is posted by a timer at the moment it comes due; the page's frame stays as a backstop for
what changes without a write. The desk's settings patch goes through the sender, which sends
the overlay that keeps the plate where it is, then the patch, then the overlay that fits the
new settings, so a held value cannot show early. The sender lays the ride over the settings the
engine holds (the ones the open carried, then each desk patch as it is posted), not over the
props, so nothing steps back in the render-to-patch gap. The message is the one the worker
already took (`settings` with `source: 'ride'`); the engine's side is unchanged.
A `settings` message gained `gone`, the list of keys taken away (optional and additive: a
message with nothing removed is byte for byte what it was, so the wire's version stays). The
desk's sender builds it with `settingsChange`, and the inbox and the Mac helper's lane both
apply it with `settingsAfter`. Phone: the phone's faders write the same ride and its plate is
the same component, so the phone version is the same code path; no phone file or touch handler
changed.

**Measured** (`npm run ridewire`, new, 44 lines, each beside the page as it was as a control):
2,000 writes on a 60 Hz page waited a mean of 8.35 ms and up to 16.66 ms before, 0 ms now, and
all 2,000 are posted (480 before, one per frame); with the page's frames stopped 25 of 25 reach
the engine (0 of 25 before); a write held 40 ms lands at 40.0 ms with no frame, never early
(before: drawn at 3 ms, stepped back at 16.7 ms, landed at 50 ms); in the render-to-patch gap
the plate reads 0.8, 0.8, 0.8 (before: 0.8, 0.2, 0.8). A sent write costs 18.9 µs on the page's
thread (it lays 418 settings and posts) against 0.04 µs with nobody listening, under a 100 µs
bar. On the real clock the sender's own timer sent a 40 ms hold at 41.0 ms. Breaking the sender
eight ways (laid over the props, the base never moved, no earlier re-arm, no sort, no listening
from the desk's patch, a timer that never fires, one a thousand times late, a cancel that does
nothing) turned one or two lines red each time. `npm run enginewire` 139 → 147 lines (the eight
for `gone`: it survives JSON, the inbox and the Mac lane end without the key, a change that
removes nothing carries no list); `npm run enginehelper -- --lane-only` gained one line and is
all ok; `inputstamp`, `rowfade` 60/60, `remotestamp`, `nativefingers`, `enginestate` 19/19,
`lint`, `sizes` and `readmes` pass. Not measured: a fader on a real worker page or under the Mac
app's door (no check can move one yet; `docs/plan/needs/50d-5b-1-ride-on-a-mac.md`), and
`npm run engineworker` did not finish in the cloud (its page control gets no engine on a
software GPU), so it is judged on main's Mac shard.

## Found
- **50d-5b-1a** *(S, V1)*: the Mac helper's lane (`EngineLane.patchSettings`,
  `scripts/dawnplate-engine.ts`) merges a `source: 'ride'` overlay into its own copy of the
  settings as a plain patch, so that copy can keep a ridden value after the overlay empties.
  The picture is the app's engine's and is not affected; the lane's copy should lay the overlay
  the way `workerHost.ts` does.
- **50d-5b-1b** *(S, V1)*: when another hand takes a ridden key (a look loaded mid-ride), the
  ride drops its shadow at React's render, so a frame between the render and the patch can show
  the engine's older value for that key until the patch lands (one frame at most; the sender
  cannot know the new value before the patch carries it).
- **50d-5b-1c** *(S, V2)*: Input Delay turned down in the middle of a hold, on a page with no
  frames: a write already held lands at the next write's timer or the desk's patch, not at its
  own new, earlier time, because the ride releases by the delay as it stands and the sender's
  queued time is the old one. With frames running the backstop lands it within a frame.
- **50d-5b-1d** *(S, V2)*: a hidden tab's timers are throttled to about one a second, so a held
  write can land up to a second late there. A worker's own timer is not throttled the same way:
  the held writes could be sent at once with their due time and released by the engine.
- **50d-5b-1e** *(S, V1)*: no check can move a fader on a real worker page (the browser checks
  have no hook for a ride's write), so `npm run engineworker` has no line for the ride.
- **50d-5b-1f** *(S, V1)*: `src/lib/README.md` is 102,378 bytes on main, 22 under the 102,400
  limit `npm run sizes` holds a file to, so this PR's sentence for the ride's `news`, `RideNews`
  and `RideLay` (242 bytes) could not go in it and is in `src/app/README.md`'s `ridePlate` line
  and `ride.ts`'s own comments instead. Nothing more can be written in the lib README until it
  is split: `readmedrift.mjs` reads one `README.md` per folder, so the split is either the
  check learning a folder's second file or `src/lib` gaining subfolders with READMEs of their
  own, as a pure move in its own PR, and it then takes the sentence for `news`.

## Notes
- **50d-5c-1** read, not started: `setGpuFailure`, `setGlLost`, `setGlEpoch` and `setStaged`
  reach into `mount.ts`, the guards, `plateHost.ts` and the component, a medium piece of its own.
- **50d-5e-1c** the pointer's view in a worker now lays the sender's ridden settings
  (`riding.ridden()`), the engine's own, so the row may be closed by a line that proves it.
- **50d-5e-2b** still waits on the owner's word for the two new words of the set
  (`docs/plan/needs/50d-5e-2b-film-pour-words.md`).
- **52-8c** main's manifest of checks went red while this PR waited ("lab48 18.4 min"): the
  caustics lines (2.2 minutes) and `bubblelevel` (3 minutes) were merged into lab48 seven
  minutes apart, each inside the 18 minutes alone. `caustics` moves to lab6 here (13.0 to
  15.2 minutes), lab48 stands at 16.2, and `npm run checks` is green again.
