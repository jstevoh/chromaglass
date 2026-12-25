# The plate's wait after the newest-open fix: a failed resize is answered, a closed open's `ready` is passed by

Ships: 13-native-6b-27b, 13-native-6b-27f, 13-native-6b-27g

Three things the last two changes to the Metal plate's open left open. All three were read from the
source; none has been seen on a Mac.

**A resize that threw was not answered as a resize (27b).** When the import of the new surfaces
failed, the helper's input chain caught it and said a bare `{"error":…}`. The app lifts its "a
resize is on its way" mark at `resized` and nothing else, so it asked for no frame until a later
resize worked. Looking closer there was a second fault behind it: the helper had already dropped
its old imports, so any frame it was then asked for threw as well and said no `drawn`.
`scripts/dawnplate-host.mjs` now answers the failure `{"resized":null,"error":…}`, which the app
already reads as a failed resize, and until surfaces are laid again it answers a draw as not drawn
and kept.

**A `ready` for a closed open ended the wait (27f).** A close written while the helper is still
starting an open does not stop that open's `ready`, and with nothing else owed the app took it for
the answer it waited for: ready, fit the box, ask for frames, all of an engine the helper closed on
its next line. `NamedSets.closed()` now marks the sets named so far and `answered()` says no for
their `ready`s. The sets are still held until then. A page in its own window now names its set
too, or a close there would count nothing.

**The page heard every `ready` (27g).** The page does nothing with `ready`
(`src/components/plateWorker.ts` drops it), so it was harmless there. It is dropped in the app all
the same, because the same line also stamped the launch's "ready" reading with whichever engine
answered first. A `ready` the plate does not wait for now goes no further than the count.

The checks came first. `npm run macshell -- --core` drives a `close` step through the probe in
seven orders and reads the app's guard from its source: against stubs that pass every `ready` it is
red on 8 lines (412 of 420), with the fix 420 of 420. `npm run enginehelper -- --size-only` now
goes on after its picture to a resize naming a surface nothing answers to: before, "answered a bare
error; the draw after it an error"; after, "resized: null; drawn: false, kept", and the next resize
draws. The Swift of the plate itself compiles only on a Mac: the pull request's `Native Mac app`
job.

No phone version: the change is inside the Mac app and its helper, and no control changed.

## Found
- **13-native-6b-27h** (XS, Claude, open) after a failed resize nothing asks again until the box
  changes size: the app's own surfaces already match the box, so `fitToPlace` sees a fit. The wall
  keeps its last picture until then. Trying once more, or making the surfaces count as not fitting
  when `resized` is null, would end it. Read from `DawnPlate.fitToPlace`, not run.

## Notes
- **13-native-6b-27b**: done here.
- **13-native-6b-27f**: done here. Its entry said each draw asked after such a `ready` is answered
  with an error; the helper answers a draw with no engine as not drawn and kept, so nothing filled
  the report. The frames asked were wasted, no more.
- **13-native-6b-27g**: done here.
- **13-native-6b-27c**: still open; this does not touch the resizes of a dragged window.
