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
