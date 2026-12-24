# The projector wall is fed by the Metal plate's own frames, at the plate's pixels

Ships: none (13-native-1h is built; it closes when the reading in `docs/plan/needs/13-native-1h-mbp.md` is in)

The owner, at the projector on 2026-12-24: the wall "seems pretty grainy", "this looks old". And the dry
run of the same morning on the show Mac read a **black** wall under the app's default plate. Both are one
gap, the one this item's own notes name: since 13-native-6c the page draws nothing while
the Metal helper plays the plate, so neither projector had a picture to show. The web view's wall mirrors
the page's canvas, and the Metal wall (13-native-1b) read that same canvas back through the CPU. And where
the page's plate was forced on to get a picture, the Metal wall showed it at two thirds of the screen's
pixels inside 1920 x 1080 (`MetalProjector.maxStage`): 1280 x 720 enlarged on the rehearsal window, 1920 x
1080 enlarged to the projector's 3840 x 2160. That enlargement is the grain.

What changed:

- **The plate hands each finished frame to a second wall.** `DawnPlate.feedWall(PlateFeed?)`: the surface
  the helper just finished goes to the layer under the page and to the projector's `CGMetalWall` in the
  same turn. No bytes leave the GPU, nothing passes the frame door, there is no stage and no cap: the wall
  shows the plate's own pixels, in the plate's format and gamut (half-float and Display P3 on an XDR
  screen, as the layer under the page has them).
- **Which surface the helper draws into next** is now a question about two walls: a surface either wall
  still shows cannot be drawn into. The rule is the core's `PlateWalls.free` (pure, probe mode
  `platewalls`): a number a wall says is busy is read only against what was carried to that wall.
- **The page opens the Metal wall under the helper whatever the menu's tick says.** The app's state says
  `byPlate`; `src/lib/wallKind.ts` (`wallWanted`) turns a state into one of three walls (`web`, `page`,
  `plate`), and `useCastSession` reopens the wall when the kind it has is not the kind the state calls for
  (the plate was taken back by the page, or came up after the wall did). For a wall fed by the plate the
  page installs no tap and resizes no canvas.
- **The Metal wall follows its screen.** Its stage and whether it fills were fixed when the window
  opened; a projector that changed mode in the show kept the old ones. They are now read from the window's
  screen when asked, a change is told to the page a quarter second after the last one (`stageChanged`),
  and a page-fed wall is told its new stage once (`stageMoved`). The presents always followed the screen
  (the display link is the layer's); the state's `screenHz` is the live rate, and the wall's own `hz` is
  still the one it opened with (13-native-1h-9). Asked for by the thread that makes the app deal with a
  projector it has never met.

Checks: `npm run macshell -- --core` 246 → 277 lines, all green in the cloud with Swift. Thirty-one are
new: fourteen known answers for `PlateWalls.free` and the half-float reader the wall's look uses, fifteen for
the page's two rules read from the source the site is built from (in six and nine lines), and the judge of
the Mac's part on a passing reading and fourteen wrong walls (a wall fed from the page, a tap left in, the
old 1280 x 720 picture, a trickle of frames, a black wall, a wall lit in one corner, a GPU error, and so
on), each of which must fail a line. The Mac's part itself (`wallInTheApp`: the real app under the
helper's plate, the show sent to the wall from the palette, then surfaces from the plate ≥ 10 a second,
nothing through the door, the wall's surfaces within 2 px of the plate's own box, presented, no GPU error,
lit) needs a dawn.node and so says it was left out on a pull request's Mac. Not a phone feature: the
projector drawn by Metal is the native Mac app's alone.

Which path the show uses: the Metal plate with this wall, once the reading is in. Until then, and as the
way back on the day, `CG_METAL_PLATE=0` (or View → Plate Drawn by Metal off) plays the page's plate with
the web view's wall, which the 2026-12-24 dry run read at 62.6 paints a second at the screen's own pixels.

## Found

- **13-native-1h-2** (M, after the reading): the wall shows the plate at the size and shape of the
  laptop's canvas box, fitted inside the projector's screen. On the show Mac that is more pixels than
  1080p but it is not the projector's 3840 x 2160, and a laptop window of another shape leaves bars. A
  second target in the helper, drawn at the wall's own size from the same engine state, is the real 4K
  wall; it costs a second plate pass each frame, so it wants its own reading at 4K.
- **13-native-1h-3** (S): the helper's frames are asked on the laptop screen's clock (120 a second on the
  show Mac); a projector at 60 or 30 shows every second or fourth and the wall counts the rest as
  `dropped`. Harmless to the picture, but it is GPU work nobody sees: ask at the slower of the two clocks
  while a wall is open, or let the performer choose which screen leads.
- **13-native-1h-4** (S, with the reading): the pool is `inFlight + 3` surfaces, sized for one wall. With
  two walls each holding what they show, read `busyWaits` in the reading; if it climbs, the pool takes one
  more surface per wall.
- **13-native-1h-5** (M, after the show): HDR on the projector. The plate is half-float on an XDR laptop
  and the projector's layer is given the same format, so a projector that offers HDR would show it. The
  one read on 2026-12-24 offered none (extended range 1.0 on an HDMI 1.4 class link): there, values past
  white clip at the wall, where the laptop shows them. What it takes: read the wall screen's own headroom
  when the window opens and on every change, tell the helper the lower of the two headrooms (or tone-map
  for the wall in the wall's own pass), and a check with a known bright patch read back from the wall.
  Until then a show on an SDR projector can be run with the plate in 8 bits (`--sdr` in a debug launch);
  whether that should be automatic when any wall screen is SDR is this item's first question.
- **13-native-1h-6** (S): if the projector's layer refuses the plate's format (`feedFromPlate` answers
  nil), the app stops saying `byPlate` and the page opens the wall its menu chose, which under the helper
  has no picture. Not seen; the honest way out is to take the plate back to the page with a note, as a
  failed helper does (13-native-6b-14e).
- **13-native-1h-7** (S): the Plate Rays overlay on a wall fed by the plate. `raysDraw` makes the
  projector drop frames while the rays own the wall (counted `yielded`, the plate's as the page's); under the helper the rays have no page
  canvas to come from. Unread.
- **13-native-1h-8** (S): the page-fed Metal wall keeps its 1920 x 1080 cap. Lifting it toward 4K means
  reading 33 MB a frame back through the CPU, four times what the 1080p read costs (13-native-1c is
  that read's wait behind a busy GPU); with the plate-fed wall there is no reason to pay that, so the cap stays and the path is
  the fallback for a page-drawn plate only. Retire it when no show plays the page's plate under the native app.
- **13-native-1h-9** (S): the wall's stats still say the refresh rate its window opened on (`hz`, kept by
  `CGMetalWall` only to report). Nothing draws by it, but a reading after a mode change should quote the
  state's `screenHz`; give the wall a way to be told, or drop `hz` from its stats.
- **13-native-1h-10** (S, with the reading): two things found by reading that only a Mac can show. A
  projector window in macOS full screen closes late, so a close and reopen in one breath may be answered
  with the window that is going, and the page then opens a web-view wall until the late `closed` word
  swaps it back. And if the Metal wall keeps failing to open while the app says `byPlate`, each later
  word from the app closes and reopens the web-view wall once (a blink, not a loop): remember the failed
  open until the wanted kind changes.
- `ShowWindow.swift` passed the 40 KB warning line (41.3 KB) with this; its Metal projector door is the
  part to move out next (a pure move, its own PR).
- The in-app wall line runs only where `CG_DAWN_NODE` names a dawn.node. The Mac that builds a pull
  request has none (13-native-6b-14h), so until one does, the show Mac's `npm run macshell` is the only
  place the line is read.

## Notes

- **13-native-1h**: the second screen under Metal is now drawn from the helper (what its notes asked for). The comparison the item asks for (the Metal projector against the web view's own, frames
  presented a second, paint to light, frames dropped) is the reading in the need file, on the laptop's own
  screen and on the projector.
- **13-native-6g-2**: `macshell` now has one launch under `CG_METAL_PLATE=1` (the wall's), which reads the
  helper's plate through the app's own counts and never through a page canvas; the pattern its other
  lines can follow.
- **13-native-1c, -1e**: both are about the page-fed wall's read through the CPU, which the show no
  longer uses once this reading is in.
- **54r-0e**: the black wall of the 2026-12-24 dry run had two causes, the helper that failed at open on
  the show Mac (13-native-6b-27, its own pull request) and this gap; with both in, a default launch should
  light the wall.
