# Archive: 60. The native Mac app: one home for tier N (continued)

The closed items of [`docs/plan/60-native-app-2.md`](../60-native-app-2.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.

## One engine, two hosts: Dawn, the surfaces and the helper

- **13-native-6b-29** — **Shipped** 2026-12-24, #2111 (`docs/plan/log/2026-12/24-13-native-6b-29-failed-open.md`). (S, Claude, shipped here) a helper that says it could not open the plate
  gives the plate back to the page, as a helper that ended does.

- **13-native-6b-25** — **Shipped** 2026-12-24, #2103 (`docs/plan/log/2026-12/24-plate-surfaces-held.md`). (S, open): on the Air a 1326 px wide canvas made the helper abort with
  "IOSurface bytesPerRow (5304) must be aligned to 16 bytes": `DawnPlate.swift`'s `makeSurfaces`
  passes width times 4 as the row, and 1326 x 4 is not a multiple of 16. Round the row up with
  `IOSurfaceAlignProperty(kIOSurfaceBytesPerRow, …)` and read the row back from the surface; a
  canvas whose width is not a multiple of 4 is a normal window size, so any user can hit it. The
  take-back after the abort was clean, so the page kept drawing.
  - 2026-12-24, #2103: shipped here: the row is asked of the system and reported as `surfaceRow`.   Read with it: in half float, the MacBook Pro's own screen, 1326 × 8 = 10608 is already a multiple   of 16, so there only an odd width asks for a bad row; in 8 bit (`--sdr`, or a screen without   extended range, as on the Air) any width that is not a multiple of 4 did. That is why the   MacBook Pro at 1326 px showed 13-native-6b-27's fault and not this abort. The reading with   `--sdr` is above, under What the Mac showed.

- **13-native-6b-27** — **Shipped** 2026-12-24, #2103 (`docs/plan/log/2026-12/24-plate-surfaces-held.md`). (S, Claude, shipped here) the Metal plate under the page never opened on the
  MacBook Pro: the app let go of the surfaces it had just named to the helper when a second canvas
  box of another size arrived before the helper had looked them up ("importIOSurface: no IOSurface
  250", 0 frames). The app now waits for `ready` before it makes a new set, and holds the set an
  open names until that open is answered.
- **13-native-6a-1a** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-13-native-6a-1-surface-ports.md`). (S): the port road itself, built and checked, taken only with
  `CG_SURFACE_PORTS=1`. Shipped here.

- **13-native-6b-3k** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-camera-rate-helper-note.md`). (S, Claude, open): a camera's frames are taken at the device's own rate;
  nothing yet asks a 120 Hz camera to slow down while the plate draws at 60.
  - 2026-12-25, #2332: owes a reading with a real 120 Hz camera   (`docs/plan/needs/13-native-6b-3k-mbp.md`).
- **13-native-6b-4b** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-13-native-6b-4b-trackpad-press.md`). (S, open): the trackpad's finger reaches the page as the mouse (AppKit's one pointer), not through `Fingers.swift`, so it still takes the page's round trip. Swift could read the trackpad's `NSTouch`es the way it reads the touch screen's, but they are not on the plate's coordinates: it needs the cursor's position as the anchor.
- 2026-12-17, #1772: the Metal reading of the new lines waits on the MacBook Pro   (docs/plan/needs/13-native-6b-5-enginehelper-mbp.md).
- 2026-12-17, #1792: the Metal reading of the new lines waits on the MacBook Pro   (docs/plan/needs/13-native-6b-5-enginehelper-mbp.md).
- 2026-12-17, #1822: the Metal reading of the new lines waits on the MacBook Pro   (docs/plan/needs/13-native-6b-5-enginehelper-mbp.md).
- 2026-12-17, #1937: the Metal reading of the new lines waits on the MacBook Pro   (docs/plan/needs/13-native-6b-5-enginehelper-mbp.md).
- 2026-12-17, #2006: the Metal reading of the new lines waits on the MacBook Pro   (docs/plan/needs/13-native-6b-5-enginehelper-mbp.md).
- 2026-12-17, #2097: the Metal reading of the new lines waits on the MacBook Pro   (docs/plan/needs/13-native-6b-5-enginehelper-mbp.md).
- 2026-12-17, #2332: the Metal reading of the new lines waits on the MacBook Pro   (docs/plan/needs/13-native-6b-5-enginehelper-mbp.md).
  - 2026-12-25, #2332: The hop on a real Mac is not read; `docs/plan/needs/13-native-6b-4b-mbp.md`.
  - 2026-12-25, #2332: Limits. Three presses at one spot with the page two behind: the third's place cannot tell it from the second, so its stroke may be laid twice. The rest are only the slower path: a plate turning more than 3 cells between Swift's look at the camera and the page's sends that press by the page; after a press the page did not make a hand of (a button over the plate, the closeup's camera) the next press goes by the page; and a press cancelled by fingers landing on the glass leaves the pointer's hover unheard until the next press.

- **13-native-6b-14i-2** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-native-mac-free-four.md`). (S, open): a film playing on the plate stops at the take-back (the
  remount starts a fresh plate; the reload stopped it too). Hand the film's file and time to
  the new plate as the remount mounts it.
  - 2026-12-25, #2332: the fix is proved in Chromium (`npm run metalpage` 17b). The app's own take-back, on WebKit, is a Mac reading (need `13-native-6b-14i-2-mbp.md`). A `pause` event is not fired when an element is emptied, so the line counts `emptied` and reads `paused` and the source directly.

- **13-native-6b-14l** — **Shipped** 2026-12-24, #2332 (`docs/plan/log/2026-12/24-page-plate-window-in-front.md`). (S, open): on the MacBook Pro with its screen locked, the debug app launched
  `--dawn-plate <out> --from-page --under-page` (alone, with `--film`, with `--grab`) writes no report
  and nothing on stdout or stderr, so 6c, 6c-2 and 6b-14 have no reading. Find whether the launch
  stops before the plate (a window that never comes up behind the lock) or the report is never
  written, and make it write a report that says which.
  - 2026-12-22, #1937: `--under-page` wrote no report with the screen on too, so it is not the lock.   6b-14, 6c-2 and 6c have no reading; 6c's WebContent CPU read 5.4–8.1%.
  - 2026-12-22, #2006: `--under-page` wrote no report with the screen on too, so it is not the lock.   6b-14, 6c-2 and 6c have no reading; 6c's WebContent CPU read 5.4–8.1%.
  - 2026-12-22, #2097: `--under-page` wrote no report with the screen on too, so it is not the lock.   6b-14, 6c-2 and 6c have no reading; 6c's WebContent CPU read 5.4–8.1%.
  - 2026-12-24, #2097: `--under-page` still wrote no report; stopped by SIGTERM at 80 s.
  - 2026-12-24, #2097: `--under-page` wrote no report again, so 6c and 6c-2 are unread.
  - 2026-12-24, #2103: the plain launch of the old build wrote no report at all while its open had   faulted (the first report is scheduled only once the helper is ready), so the before of this   reading has the fault's line only from the `--sdr` launch.
  - 2026-12-22, #2332: `--under-page` wrote no report with the screen on too, so it is not the lock.   6b-14, 6c-2 and 6c have no reading; 6c's WebContent CPU read 5.4–8.1%.
  - 2026-12-24, #2332: `--under-page` still wrote no report; stopped by SIGTERM at 80 s.
  - 2026-12-24, #2332: `--under-page` wrote no report again, so 6c and 6c-2 are unread.
  - 2026-12-24, #2332: the run now writes a report that says which, so the item ships. What it   was to unblock is still unread: 6c, 6c-2 and 6b-14 have no reading on the MacBook Pro, because   the engine faults at open. Their runs now leave a waiting report naming the fault, and their   needs files say what they wait on.
  - 2026-12-24, #2332: the plain launch of the old build wrote no report at all while its open had   faulted (the first report is scheduled only once the helper is ready), so the before of this   reading has the fault's line only from the `--sdr` launch.

- **13-native-6b-14n** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-camera-rate-helper-note.md`). (S, Claude, open) *The app can drop its own eight-second note* once pages
  in the field carry their own word. It needs a way for the app to know which page it has (a
  `__cgPageKnowsHelperLost` mark on the window, read before it lays the note).

- **13-native-6b-14o** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-phone-sheet-close.md`). (S, Claude, idea) *The remote's warn line is checked by the snapshot and
  the delta, not in a browser.* A line in `npm run phone`'s remote page with a stand-in state
  would see `RemotePlateLost` drawn.

- **13-native-6b-29b** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-plate-says-why.md`). (S, Claude, open) an `open` that is never answered and says nothing: a
  helper hung in its open (a GPU wait that never returns) says no fault and no word, and the
  stage waits as before. Wants a watchdog in `DawnPlate` (no `ready` and no word N seconds after
  an `open` went down the pipe takes the plate back), with N read on the laptop's slowest honest
  open first.

- **13-native-6b-29d** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-plate-says-why.md`). (S, Claude, open) the helper leaves the engine it mounted half-open after
  a failed open (`openApp` ran, `openSurfaces` threw). A second open closes it and the app now
  retires the helper, so nothing leaks past the take-back; closing it in the catch is tidier.

- **13-native-6b-29h** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-plate-says-why.md`). (S, Claude, open) the app cannot make the surfaces for a held open (the
  place handler records "no surfaces of W×H" and returns): the open is never sent, so the stage
  waits as it did here. It should end the plate the way `openGaveUp` does.

- **13-native-6b-27b** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-plate-wait-tidy.md`). (S, Claude, open) a resize whose import throws is answered only by the
  helper's bare `{"error":…}` line, never by `resized` (scripts/dawnplate-host.mjs, the catch on
  its input chain), so the app's `resizing` stays up and it asks for no frame until a later resize
  succeeds. The helper could answer `{"resized":null,"error":…}` as it does with no engine, which
  the app already reads as a failed resize.
  - 2026-12-25, #2332: done here.
  - 2026-12-25, #2332: , **13-native-6b-27c**: still open; this does not touch a resize that fails   half way or the resizes of a dragged window.

- **13-native-6b-27c** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-show-runs-on-through-resizes.md`). (S, Claude, open) while a window is dragged every box that does not fit
  makes a new set and sends a resize, and each new set frees the one before it: a resize the helper
  has not reached yet then names surfaces that are gone, and fails with an error line. The last
  resize names the set that stays, so the plate ends right, but the report fills with errors and
  the engine is resized for nothing. One resize in flight at a time (the next sent when the last is
  answered) would end both.
  - 2026-12-25, #2332: still open; this does not touch the resizes of a dragged window.
  - 2026-12-25, #2332: done here.

- **13-native-6b-27d** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-second-open-before-ready.md`). (S, Claude, open) the wait in 6b-27 ends at the helper's first `ready`, not
  at the answer to every open. On a second open sent before the first one's `ready` (a reopen while
  the helper is still starting), that first `ready` lets a new box make a set and send a resize
  that queues behind the second open, and every such resize but the last names surfaces that are
  gone by the time the helper reaches it. The second open's own set stays held, so the plate still
  opens; what is left is the resize errors of 6b-27c in one more place. Found by reading, in the
  review of this entry's check; not run. Waiting for "no open unanswered" is not the fix as it
  stands: an open that faults is never answered, its set stays held until the helper ends, and
  every later resize would wait for ever. It belongs with the work that makes a fault at open a
  refusal.
  - 2026-12-25, #2332: done here. Defined in `24-plate-surfaces-held.md`. The MacBook Pro reading   is in `docs/plan/needs/13-native-6b-27d-mbp.md`.

- **13-native-6b-27e** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-plate-says-why.md`). (S, Claude, open) in three of the four launches of the Mac reading a note
  "The plate stopped, save a report?" was on the page 12 s in, two of them launches whose reports
  hold no error and whose plate was drawing at 119 frames a second. It looks like the page offering
  the crash log kept from the launch before, on a launch that is fine; that is read off four
  screenshots, not checked in the code. Find what raises it and whether a clean launch should show it.
  - 2026-12-24, #2332: no fault was logged as fatal. A worker or helper fault is written at level error, and only a   crash the page catches, 20 s with no frame, or three device losses in a minute are fatal. The note was the stop of the   launch before: native launches share one web store, and the button offers the last load's stop too, but in the same words   as a stop now. Read from the code and from the order of four launches (the two clean ones that showed it had been sent no   fault, and followed launches whose plate did stop), not from the stored log itself. The chip and the button now say "The   plate stopped last time"; the offer stays. `npm run crash` holds both wordings, and the whole chip on a 360-wide phone.
  - 2026-12-25, #2332: nothing left to do. The note was the stop of the launch before, offered in the   words of a stop now; it says "The plate stopped last time" since   `docs/plan/log/2026-12/24-lava-lamp-no-flash.md`, and `npm run crash` holds both wordings.

- **13-native-6b-27h** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-plate-says-why.md`). (XS, Claude, open) after a failed resize nothing asks again until the box
  changes size: the app's own surfaces already match the box, so `fitToPlace` sees a fit. The wall
  keeps its last picture until then. Trying once more, or making the surfaces count as not fitting
  when `resized` is null, would end it. Read from `DawnPlate.fitToPlace`, not run.

- **13-native-6b-27f** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-plate-wait-tidy.md`). (S, Claude, open) a `close` the page sends before its open's `ready`: the
  app forgets the engine at the close, but that open's `ready` still comes, and with no open owed
  it sets the engine up as ready, fits the plate and starts asking for frames of an engine the
  helper closes on its very next line. Read from `DawnPlate.took` and the `close` case, not run.
  Each ask is answered with an error until the next open; nothing is drawn wrong, the report fills.
  Counting closes as the core counts opens (a `ready` whose open was closed ends no wait) would end
  it.
  - 2026-12-25, #2332: done here. Its entry said each draw asked after such a `ready` is answered   with an error; the helper answers a draw with no engine as not drawn and kept, so nothing filled   the report. The frames asked were wasted, no more.

- **13-native-6b-27g** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-plate-wait-tidy.md`). (S, Claude, open) the page still hears an older open's `ready`: every typed
  line of the helper is passed on to the page as it was written, so with two opens the page is told
  `ready` twice. Lines the page sends after the first are now held until the newest open's `ready`,
  so none is lost, but what the page does with a `ready` for an engine it has already replaced was
  not read. Read `src/components/plateWorker.ts`'s side and either drop the older one in the app or
  say why it is harmless.
  - 2026-12-25, #2332: done here.
- **13-native-6b-29k** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-13-native-1h-2n-4-harness-gaps.md`). (S, Claude, open) `openApp` (`scripts/dawnplate-app.ts`) can throw after its
  engine started (a canvas format the surfaces are not, a warm frame that threw), and then nothing
  holds that engine and `closeHalfOpen` has nothing to close: it lives on, taking memory, until the
  helper ends. It should close its own engine before it rejects. Read from the source, not seen;
  left out because another pull request was changing that file.
  - 2026-12-26, #2467: The full `npm run enginehelper` runs on a cloud session with   `mesa-vulkan-drivers` and `libvulkan1` installed; without them it fails with `no-adapter`.
