# 13-native-6b-3k, 6b-14n: a fast camera is slowed to the plate's rate, and the lost helper is said once

Ships: 13-native-6b-3k, 13-native-6b-14n

**6b-3k: the camera's rate.** The picked window has asked for sixty frames a second since
6b-3e; the camera beside it was opened with no rate at all. A 120 Hz camera gave the plate two
frames for every one it can show, each converted, copied into the ring and named to the helper,
and every other one thrown away there. The app now asks the device itself for the plate's rate
once its format is chosen, and lets it go again when the film closes. Slowing the device rather
than dropping frames saves the conversion and the bus, and lets the shutter stay open longer in
a dark room.

Which rate is `CameraRate` (ChromaGlassShellCore). AVFoundation raises an exception Swift
cannot catch for a duration outside the camera's own ranges, so at a range's end the range's own
duration is handed back untouched and only a rate well inside a range is written out. A camera
with no rate at the plate's takes the slowest above it (90 of 90 and 120); one that offers only
less than sixty below its 120 is left alone, since that would halve the movement; one already at
or under sixty is not touched. The film's state says what the camera ran at, what was asked and
what it kept (`cameraRate`).

**6b-14n: the note over the picture.** Since 14j the page says a lost Metal helper itself, on
the desk's strip and on the phone, and the app still laid its own eight-second note over the
plate. The page now marks its window (`__cgPageKnowsHelperLost`) at the moment it says the word,
and the app lays its note only where the mark is not there. The mark means "I have said it", not
"I could": a page with no plate of the app's to take back, or one from before this, still gets
the note, and so does a page that had to be loaded again.

The check is `npm run macshell -- --core`, two new parts of it. `scripts/macshell-lost.mjs` runs
the real `plateMac.ts` on a stand-in window under the app's own two scripts, so the two spellings
of the mark cannot part; `scripts/macshell-camerarate.mjs` holds sixteen known cameras and 63
made ones.

Phone: nothing new to build. The phone's word for the loss has been there since 14j, and it is
now the word, not the second one.

## Found

- **13-native-6b-14p** (S, Claude, idea): with no phone linked and the desk closed, a lost helper
  is now seen only when the desk is next opened (its strip keeps the word for the launch) and in
  the app's log. That is what a projected show wants, but an operator on the show's own Mac might
  want a mark on the menu bar's item.

## Notes

- **13-native-6b-14j** shipped 12-22; what is left of it is the MacBook Pro's reading
  (`docs/plan/needs/13-native-6b-14j-mbp.md`), which now also reads that no note is laid.
- **13-native-6b-14m** no longer waits on anything: 14j is on main.
- **13-native-7b** has its grade (7b-1); only the MacBook Pro's reading is left.
- **13-native-7b-2** was not taken here: it changes `src/lib/drawGate.ts`, which the open
  worker-plate pull request also changes. After that one.
- **13-native-6b-3k** owes a reading with a real 120 Hz camera
  (`docs/plan/needs/13-native-6b-3k-mbp.md`).
