# 13-native-6b-14i: the plate taken back in place, read on the MacBook Pro
Need: mac
Mac: mbp
Item: 13-native-6b-14i
Run: `swift build` in mac/, then under maclock launch the debug app on a scratch data folder (`CHROMAGLASS_USER_DATA=<folder>`) with the Metal plate playing, a set loaded and moved to its third cue, the Design desk open on a tab other than the first; `kill -9` the wall's helper (the Dawn helper's `node`), with the host log and the web inspector's console open; once more with a projector window up
Waits: the host log says "the page takes the plate back in place … no reload" (not "reloading"); within a few seconds the plate draws again on the page's own engine with "The Metal plate stopped…" on top; the set is still on its third cue and the desk on the same tab (no reload: the inspector's console keeps its earlier lines); the hands and the Preview work on the page's engine; the projector window shows the page's plate
Added: 2026-12-21

The cloud's checks are `npm run metalpage` (lines 15 to 18: the built page in Chromium with a
stand-in door takes the event, keeps a window mark and its desk tab, mounts a new canvas on its
own engine and hears no second `open`; a doorless page leaves it uncancelled) and
`npm run macshell -- --core` (the app's script against a page that takes it and one that does
not, and its wiring read from the source). Neither is WebKit, nor the real helper's death.
This thread had no Mac linked, so the reading is owed rather than taken.

Reading 2026-12-22 at `4506f10` (screen on and display awake all night, checked before each run; plan log `docs/plan/log/2026-12/22-mbp-readings.md`): forced Metal plate, the wall helper killed with `kill -9` at 25 s: the host log reads "the page takes the plate back in place: 0 of 4 scripts out, no reload"; a mark set on the page survived (no reload) and "The Metal plate stopped…" showed at 25.1 s. Oddity: "helper ended (9) after 0 frames", so the forced plate in check mode drew nothing before the kill. The set at its third cue, the desk tab, the hands, the Preview and the projector window need a hand and are still owed.

Reading 2026-12-24 on the MacBook Air at `fda70ed91` (swap 9 to 12 GB on every run, so timings are not clean; plan log `docs/plan/log/2026-12/24-late-mbp-air-readings.md`): 1 FAIL. With `CG_METAL_PLATE=1` the wall's Dawn helper aborted by itself after 2 s and 0 frames: "IOSurface bytesPerRow (5304) must be aligned to 16 bytes" at a 1326 px canvas (13-native-6b-25). The take-back after that abort was ok: no reload, 0 of 4 scripts out, the event once, the note shown, the same document at 1440x900. Needs 6b-25 before the kill can be read on the Air.

Reading 2026-12-24 on the MacBook Pro at `fda70ed91` (screen on: lock flag absent, display on, checked before the run; plan log `docs/plan/log/2026-12/24-late-mbp-air-readings.md`): the mark kept across the kill (`markKept` set before the kill), 3 canvases at the start and 3 at the end, door true, the note seen at 25.1 s; the host log reads "the page takes the plate back in place: 0 of 4 scripts out, no reload". The cue read null before and after the two `seq-next`, so the set's cue was not checked by this run. App exit 0 at about 63 s.
