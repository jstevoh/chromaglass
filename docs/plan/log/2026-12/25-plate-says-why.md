# 13-native-6b-29b: a plate that cannot open, cannot take the window's size, or goes silent says so

Ships: 13-native-6b-29b, 13-native-6b-29d, 13-native-6b-29h, 13-native-6b-27h, 13-native-6b-27e

What was open. Since 6b-29 a Metal plate whose helper says it could not open is taken back and the
page draws. Read from the source, four ways to a dead wall were left with nothing said:

1. A helper stuck inside a driver call says no fault, no word, and does not end (29b).
2. An open the app has no surfaces for is never sent, so nothing can answer it (29h).
3. A failed resize left the app holding surfaces of the right size, so its own test said "fits" and
   it never asked again: the wall stood on its last picture (27h).
4. The engine a failed open had mounted stayed alive behind the word (29d).

And whatever went wrong, the note on screen said the same thing, "The Metal plate stopped".

What changed. The app counts the lines the helper owes an answer to, `open` and `resize`, and the
answers. No answer for 30 s, counted from the newest answer and not from the ask, means a stuck
helper and not a slow one. It is ended with SIGKILL, because a stopped process or one held in the
driver does not act on a polite one, and from a queue of its own, because the app's main thread may
itself be blocked writing to that helper's full pipe. An open with no surfaces is given up like a
failed open. A failed resize is asked again on a new set of surfaces after 0.25, 1 and 3 s, and at
the fourth failure the plate is given up; one that works starts the count over, and while a drag
has later resizes on the way, or a try already put off, a failure waits for those (without that,
four frames of a drag the app had no surfaces for used up every try in about 50 ms). The helper closes the half-open engine
before it says its word. The note now says which it was: could not open, could not follow the
window's new size, stopped answering, or stopped. A page that takes the plate back in place says the
loss itself and the note stays off the picture (6b-14n), so the app sends the same sentence with the
take-back event and the phone shows it for the rest of the launch.

Measured. `npm run enginehelper -- --open-only`, on Dawn itself: a resize sent straight after an
open that failed was answered as if the plate were up (`resized`, 256 x 256) before, and with
`null` and "no engine to resize" after. `npm run macshell -- --core` has 10 new lines
(`scripts/macshell-platewatch.mjs`, and one in `macshell-lost.mjs`); 23 faults planted one at a time in the app's and the helper's half each turn one
of them red. The app's half compiles only on a Mac (the pull request's `Native Mac app` job), and a
really stopped helper is the laptop's reading: docs/plan/needs/13-native-6b-29b-mbp.md.

No phone version: the change is inside the Mac app and its helper, and no control changed.

## Found
- **13-native-6b-29i** (S, Claude, open) a helper that sticks while only drawing, with no open and
  no resize owed, is still not noticed: the plate freezes on its last frame. Frames are not counted
  as asks because the app stops asking when the window is covered or the show is held, and an answer
  can come from before the stick; it wants a rule for "asked for a frame and nothing came" that a
  sleeping display does not trip.
- **13-native-6b-29j** (S, Claude, open) the app writes to the helper on its main thread, and a
  helper that reads nothing fills the pipe, so the app itself can hang until the watch ends the
  helper (up to 30 s). A write queue of its own would keep the desk alive. Read from
  `DawnPlate.write`, not seen.
- **13-native-6b-29k** (S, Claude, open) `openApp` (`scripts/dawnplate-app.ts`) can throw after its
  engine started (a canvas format the surfaces are not, a warm frame that threw), and then nothing
  holds that engine and `closeHalfOpen` has nothing to close: it lives on, taking memory, until the
  helper ends. It should close its own engine before it rejects. Read from the source, not seen;
  left out because another pull request was changing that file.

## Notes
- **13-native-6b-29e**: covered by 29b's watch, as its entry said: an open left without the word by
  a throw outside the lane's own catch is ended after 30 s.
- **13-native-6b-27e**: nothing left to do. The note was the stop of the launch before, offered in the
  words of a stop now; it says "The plate stopped last time" since
  `docs/plan/log/2026-12/24-lava-lamp-no-flash.md`, and `npm run crash` holds both wordings.
