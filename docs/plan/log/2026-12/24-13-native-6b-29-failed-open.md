# 13-native-6b-29: a Metal plate that cannot open gives the plate back

Ships: 13-native-6b-29

Seen on the laptop in the plate-speed runs: the Dawn helper threw in its `open` (`importIOSurface:
no IOSurface 280`, in `openSurfaces`, 1.90 s after launch), said a `crash` fault and lived on. The
app takes the plate back when the helper ends on its own (6b-14e) or cannot start, and neither had
happened, so it recorded the error and passed the fault to the page, which logs faults; the stage
stood on "Starting the graphics" with no plate and the helper still alive at 30 s. For a show that
is the worst failure the Metal plate has: no picture and no fallback.

**Which faults before `ready` are fatal.** Not all of them, so "a fault before ready takes the
plate back" is the wrong rule. A lost device says a fault and comes back on a new device (6b-11);
a line the helper cannot read says one and harms nothing; and "before ready" is not a fixed time,
because a page that rebuilt opens again on a helper that was ready a moment ago (6b-13). Neither
the fault's `kind` (the failed open and an unread line both say `crash`) nor its timing tells them
apart from the app's side. The helper knows, though: it is the one holding an `open` it will not
answer. So it says so, in its own words (no `type`, like `resized` and `grab`), straight after the
fault: `{ opened: null, error }`, in the one place an open can fail, the catch around it (the
wire's reader looks at a line's `type` alone, so it never drops an open; an open with a field
missing throws like any other). The engine's typed messages (`FaultMsg`) are unchanged.

**The app's half.** The core reads the word (`PlateFallback.openFailed`: no `type`, an `opened`
that is not an object; the reason is the error's first line, cut at 200) and the plate acts on it
as on a helper's ending: frames stop being asked, the report is written, a Preview's layer is
hidden, the build's choice is refused as for any helper failure, and the app's `onEnded` closure
runs once with `PlateFallback.openFailedStatus` (-29, a number no process ends with, so a report
tells a failed open from a dead helper). From there it is 6b-14e's road unchanged: the wall is
retired (which tells the living helper to quit) and the page takes the plate back in place with
the note; a Preview is told, and made again at the page's next `open`. The page needed no change:
`npm run metalpage` already takes the plate back at a page whose door never answered `ready`.

Checks, written first and red on main:
- `npm run enginehelper -- --open-only` (new, `scripts/enginehelper-open.mjs`, in the full run
  too): a real helper is sent a line that is no message, an open naming a surface that does not
  exist, a good open, and a lost device. On main: answers carrying `opened` 0 (bar exactly 1),
  everything else met. Now: 1, straight after the failed open's fault, with the import error;
  the unread line and the lost device say none; `ready` once after it; 2 frames on the new device.
- `npm run macshell -- --core` 246 → 249: 22 known lines through `cgshell-probe platefallback
  openfailed` (on main the probe has no such door: status 64), the status and what it asks for
  (wall take back, Preview told, a measuring run left), and the helper's and the plate's wiring
  read from their sources.

The app's half is AppKit: compiled by the PR's Native Mac app job, read on a Mac in
docs/plan/needs/13-native-6b-29-mbp.md.

## Found

- **13-native-6b-29** (S, Claude, shipped here) a helper that says it could not open the plate
  gives the plate back to the page, as a helper that ended does.
- **13-native-6b-29b** (S, Claude, open) an `open` that is never answered and says nothing: a
  helper hung in its open (a GPU wait that never returns) says no fault and no word, and the
  stage waits as before. Wants a watchdog in `DawnPlate` (no `ready` and no word N seconds after
  an `open` went down the pipe takes the plate back), with N read on the laptop's slowest honest
  open first.
- **13-native-6b-29c** (S, Claude, open) why IOSurface 280 was gone at open. The app names the
  surfaces it made in the `open` it holds for the page; if the box changed size while the open
  was held, the ids in it may be of surfaces already remade. The plate-speed thread has the two
  reports; with this change the show survives it, but the plate is the page's, not Metal's.
  A lead from this PR's review, read from the source and not proven: after the open has gone down
  the pipe, a move of the box to a size the surfaces do not fit makes new surfaces at once and
  sends a `resize` (`DawnPlate`'s place handler), while the helper is still mounting the engine
  (about 2 s on the laptop, and the fault came at 1.90 s) and imports the open's ids only after
  that, by when the app has let those surfaces go. If so the cure is to keep the open's surfaces
  until `ready`, or to hold the resize until then.
- **13-native-6b-29d** (S, Claude, open) the helper leaves the engine it mounted half-open after
  a failed open (`openApp` ran, `openSurfaces` threw). A second open closes it and the app now
  retires the helper, so nothing leaks past the take-back; closing it in the catch is tidier.
- **13-native-6b-29e** (S, Claude, open) a line thrown on outside `engineIn`'s try (the stdin
  chain's own `{ error }`) can leave an open unanswered without the word; 29b's watchdog covers it.
- **13-native-6b-29f** (S, Claude, open) a Preview's helper whose open failed idles until the
  page's next `open` retires it; retiring it at once would free its memory sooner.
- **13-native-6b-29g** (S, Claude, open) a `resize` that throws in the helper says `{ error }`
  and never `resized`, so the app's `resizing` stays set and it asks for no more frames: the
  plate freezes with a living helper, the same shape as this item one message later. Say
  `{ resized: null, error }` there (the app already reads that word) and hold it in enginehelper.
- **13-native-6b-29h** (S, Claude, open) the app cannot make the surfaces for a held open (the
  place handler records "no surfaces of W×H" and returns): the open is never sent, so the stage
  waits as it did here. It should end the plate the way `openGaveUp` does.

## Notes

- **13-native-6b-14e** the take-back road is reused whole; its needs file's Preview reading is
  still owed and now has a second way in (a failed open, no kill needed).
- **13-native-6b-29c** seen again the same day, and at default settings: the projector
  reading's dry run at `c58f94e` (arm A) had the open fail on "no IOSurface 163" with nothing
  moved by hand, plate 0 frames and wall 0 paints in 110 s. So on the laptop a default launch
  meets it, not only the plate-speed runs: until 29c is cured every such launch ends on the
  page's plate through this change, and Metal draws no plate there. It is the item to take next.
- **13-native-1h** the wall (the projector window, the web view's or Metal's) is painted by the
  page's present step alone (`present.ts` to `__chromaglassMirror`); nothing feeds it from the
  helper's surfaces. So after this change's take-back the wall should light again with the
  plate (read from the source; the needs file asks for it on the laptop in both kinds of wall),
  and a helper's plate that opens well still leaves the wall black until 1h is built.
- **13-native-6b-13** a second `open` on a ready helper that fails now also takes the plate
  back: the first engine was closed by the reopen, so there is nothing left drawing.
