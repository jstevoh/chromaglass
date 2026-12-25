# A second open before the first one's `ready`: the wait ends at the newest open's answer

Ships: 13-native-6b-27d

Since 13-native-6b-27 the app makes no new set of surfaces and sends no resize until the Metal
plate's helper says `ready`. The wait ended at the helper's *first* `ready`, whichever open it
answered. The page can open twice before the helper has answered once (a reopen while the helper
is still starting), and the helper takes its lines strictly in order, one `ready` for each open, so
the first `ready` it writes is the first open's, with the second still ahead of it.

Read from the source, not seen on a Mac. Two cases, by where the second open was when that first
`ready` came:

- **Already sent.** Every new box after that `ready` made a set and sent a resize, and each resize
  queued behind the second open. Each new set frees the one before it, so every resize but the last
  named surfaces that were gone when the helper reached it: an error line each, and an engine
  resized for nothing. This is the case the item described.
- **Still kept back for its canvas's box** (the app writes an open under the page only once the
  page has said where the canvas is). Worse, and not in the item: the app took the first `ready` as
  the engine being up, let the page's waiting lines go to an engine the second open was about to
  replace, and started asking it for frames. When the second open's own `ready` came the app had
  already stopped waiting, so nothing at that `ready` fitted the plate to its box or said the stage
  and the film again to the new engine.

The fix is one rule in the core and one condition in the app. `NamedSets.noneOwed(kept:)`
(`mac/Sources/ChromaGlassShellCore/PlateSurfaces.swift`) says, after a `ready` is counted, whether
the helper still owes an open an answer: one named and not yet answered, or one the plate keeps
back. `DawnPlate.took` ends the wait only when it says none is. So the newest open's `ready` ends
the wait, lets the waiting lines go, fits the plate once and starts the frames, and an older open's
`ready` only lets that open's set go, as before. A plate that is not under the page never names a
set and never keeps an open back, so nothing changes there.

It cannot wait for ever. Since 13-native-6b-29 an open the helper cannot finish is answered too
(`opened: null`), and the app ends the plate on it and gives the page its own plate back; a helper
that ends lets every set go (`ended`). So each open is answered by `ready` or ends the plate.

The check came first: `npm run macshell -- --core` drives the rule through the probe
(`cgshell-probe platesurfaces`, which now takes a `keep` step and says after each step whether an
open is still owed) for one open, a second open sent before the first `ready`, a second open kept
back at the first `ready`, a reopen after a `ready`, and an open that replaces a kept one; and
reads the app's guard from its source across every `DawnPlate*.swift`: the count comes first, the
guard asks the core, and the wait is ended in exactly one place. Against the plate as it was on
`main` the same check is red on three lines (353 of 356); with the fix, 356 of 356.
`npm run enginewire` and `npm run sizes` pass; `DawnPlate.swift` went from 88,745 to 88,690 bytes.
The Swift of the plate itself compiles only on a Mac: the pull request's `Native Mac app` job.

## Found
- **13-native-6b-27f** (S, Claude, open) a `close` the page sends before its open's `ready`: the
  app forgets the engine at the close, but that open's `ready` still comes, and with no open owed
  it sets the engine up as ready, fits the plate and starts asking for frames of an engine the
  helper closes on its very next line. Read from `DawnPlate.took` and the `close` case, not run.
  Each ask is answered with an error until the next open; nothing is drawn wrong, the report fills.
  Counting closes as the core counts opens (a `ready` whose open was closed ends no wait) would end
  it.
- **13-native-6b-27g** (S, Claude, open) the page still hears an older open's `ready`: every typed
  line of the helper is passed on to the page as it was written, so with two opens the page is told
  `ready` twice. Lines the page sends after the first are now held until the newest open's `ready`,
  so none is lost, but what the page does with a `ready` for an engine it has already replaced was
  not read. Read `src/components/plateWorker.ts`'s side and either drop the older one in the app or
  say why it is harmless.

## Notes
- **13-native-6b-27d**: done here. Defined in `24-plate-surfaces-held.md`. The MacBook Pro reading
  is in `docs/plan/needs/13-native-6b-27d-mbp.md`.
- **13-native-6b-27b**, **13-native-6b-27c**: still open; this does not touch a resize that fails
  half way or the resizes of a dragged window.
- **13-native-6b-29**: this fix leans on it. A failed open is not counted as answered in the core,
  because in page mode it ends the plate; if a failed open is ever made survivable, count it.
- **13-native-6b-22c**: open pull requests #2093, #2043 and #2117 also change `DawnPlate.swift`
  (the three the split made room for), and #2117, #2125 and #2128 the probe. This one changes two
  lines of `took` and adds one case to the probe's `platesurfaces`; whichever merges second brings
  `main` in if git asks.
- **52-8c**: its check (`npm run caustics`, 2.2 minutes) moves from `lab48` to `lab6` here. Two
  merges eleven minutes apart on 2026-12-25 each put a check in `lab48` (2.2 and 3 minutes), which
  then added to 18.4 where a part may hold 18, so "The manifest of checks" read red on main and on
  every pull request that took main. After the move `lab48` holds 16.2 minutes and `lab6` 15.2.
  Nothing the check runs or asks has changed.
