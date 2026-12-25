# 13-native-6c-7 and 6c-10: the Preview's corners are covered, and a put-away Preview asks for nothing

Ships: 13-native-6c-7, 13-native-6c-10

Two questions about the Design desk's Preview as a second Metal plate were left for a look on the
MacBook Pro, because each was about what the app shows. Both have an answer in the code, and each
now has a check in the cloud. Neither needed a change to the app.

**The corners (6c-7).** The desk draws the Preview's box round and the Metal layer under it is
square, so the layer would show past the round line at each corner. The item offered a radius in the
`rect` line. Since 13-native-1h-13 the app's clear style paints the desk's colour back around the
box as that box's own outer shadow, and a CSS shadow follows the round corner of the box it belongs
to. So the page covers the corners itself. `npm run metalpage` now photographs the four corners at
three pixels to a point with no backdrop: 228 of 228 pixels between the round line (10 px) and the
square box are covered, 57 a corner, and the box inside the line is clear (3,856 of 3,856 by the
corners, and 1,519,969 of 1,519,969 across the middle beside the desk's first-visit tip card). With the
painting back struck out, the control, 0 of the 228 are covered. The style read is the app's own,
out of the Swift, and the browser is Chromium: the app's WebKit is the one thing left to look at.

**The asks (6c-10).** The question was whether the wall library's display link keeps asking for
frames on a layer of no size. It does not matter, because the link is not what asks. Each refresh
calls `tick`, and `tick` leaves before it asks unless the plate's `asking` is up; the page's `close`
takes that down, and only the `ready` of the next open raises it. So the second helper is asked for
nothing while the Preview is away, however often the link ticks. What may be left is the tick
itself: one hop to the plate's queue and out again. `npm run macshell` (`macshell-plateasks.mjs`)
reads every place in the app that asks for a frame (3, in 2 functions) and every place that raises
the word (2), and puts the same rules to fifteen copies of the text with a fault planted in each: 15 of
15 refused. The first draft of it missed that `begin()` has a second caller (a helper with no page);
two of the planted faults are that one. An independent read then found five more ways past it (the
word set by a sum or turned over, a dotted `begin`, a `draw` second in its line or sent as text, a
`close` that leaves early); each is refused now and planted.

**A red line found on the way.** `npm run metalpage` was red on main, 2 of 29: it said that no
picture may cross to the helper, and 37x-12e sends the performer's mark across as pixels on purpose,
for the logo reveal. The check runs only on main, so nothing said so on that pull request. It now
says what is true and is stricter for it: exactly one picture crosses, it is the mark, as pixels, at
its own 128 by 32, 16,384 bytes and the ramp that was drawn, and no still, pour frame or draw. 30 of 30 now.

## Found

- **13-native-6c-11** (S, Claude, open) the need for 13-native-6c-2 has been tried five times on the
  MacBook Pro and never read, each time for a fault since fixed (6b-14l, 6b-25, 6b-29). It should be
  the first thing run on the next free slot there, with what this entry answers left out of it.

## Notes

- **13-native-6c-3**: not built, and its text is out of date. "No frame of them is read" is not so
  with a file playing: the film sense reads the film element's pixels twenty times a second while
  Film Drive or Film Impact is up (`src/hooks/useFilmSense.ts`), and the desk's little screen draws
  the element every tenth of a second (`src/components/VideoShelf.tsx`). There is no sound to keep,
  since the element is muted. Its clock is what the app's film follows (`src/engine/macFilm.ts`), and
  pausing a poured video tells the app that the pour stopped (`src/app/usePour.ts`). So stopping it
  needs a kept clock and another road for those two readers, such as small pictures back from the
  app's own decoder. It still waits on the film lane's readings (`needs/13-native-6b-3-film-mbp.md`
  and `needs/13-native-6b-3b-desk-film-mbp.md`), which say what the page's decode costs beside it.
- **13-native-6c-2**: its reading is still owed; `needs/13-native-6c-2-mbp.md` says what is answered.
- **37x-12e**: its mark on its road is now held by `npm run metalpage`.
