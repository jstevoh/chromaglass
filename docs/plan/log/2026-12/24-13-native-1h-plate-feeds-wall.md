# The projector wall is fed by the Metal plate's own frames, at the plate's pixels

Ships: 13-native-1h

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
nothing through the door, the wall's surfaces within 2 px of the plate's own box (`#liquid-canvas`), presented, no GPU error,
lit) needs a dawn.node and so says it was left out on a pull request's Mac. Not a phone feature: the
projector drawn by Metal is the native Mac app's alone.

Which path the show uses: the Metal plate with this wall, once it is drawn at the wall's size
(13-native-1h-2); as read today it is lit and smooth but soft. Until then, and as the way back on the day, `CG_METAL_PLATE=0` (or View → Plate Drawn by Metal off) plays the page's plate with
the web view's wall, which the 2026-12-24 dry run read at 62.6 paints a second at the screen's own pixels.

The reading, on the show Mac with the owner's 4K projector plugged in (2026-12-24, one locked job, this
branch merged with 13-native-6b-27's; the projector at 3840 x 2160 and 60 Hz, drawn 1920 x 1080 at 2x,
the same at the start, through fourteen samples and at the end; the laptop's screen at 120 Hz):

- **The wall is lit, by the plate.** Held two minutes: `open true, byPlate true`, the page's tap absent,
  out `[3840, 2160]`. At 10, 70 and 120 s the wall had taken 1180, 8304 and 14250 surfaces from the plate
  (118.7 and 118.9 a second), 0 frames through the door, 0 bad, 0 GPU errors, pool full 0. Read back from
  the wall: 3840 x 2160 rgba16float, brightest 253 / 218 / 227, 91.7% lit. Before this the same launch
  showed a black wall.
- **It presents 53.6 and 55.1 new frames a second on the 60 Hz projector** (504, 3721 and 6478 presented;
  675, 4582 and 7771 dropped, which is the half of a 120-a-second plate a 60 Hz screen cannot show; 87, 369
  and 545 repeats, about 4.5 refreshes a second that showed the frame before). The page-fed wall read
  30.0 of 115 on the 30 Hz link of the morning. The plate itself kept 118.2 to 118.5 frames a second with
  `busyWaits` 0, and the layer under the page kept presenting 59.5 a second on the laptop, so two walls
  do not starve the helper (13-native-1h-4's question).
- **It is not sharp.** The plate's surfaces are 1326 x 684: the plate's box in a 1440 x 830 point window
  is 663 x 342 points, times two. MetalFX enlarges that 2.9 times to 3840 x 1981, with bars of about 90
  px above and below. To the eye (a capture of the projector's screen): the plate, full width, soft and
  smeared, not blocky. The page-fed wall it replaces had a larger source (1920 x 1080). This is
  13-native-1h-2 below, now with its numbers, and it is the next piece.
- **One wall line of `npm run macshell` was red, and the fault was the line's**: `the wall is fed at the
  plate's own pixels — surfaces 1326x684, the plate's box 2880x1660`. The bar read "the largest canvas on
  the page", which in the app is the hidden song caption canvas over the whole window; the plate's canvas
  is `#liquid-canvas`, 663 x 342 points there (read on the built site at that window size and 2x), which
  the surfaces match to the pixel. The bar now reads that canvas; its two pixels are unchanged. The other
  seven app lines were green as printed (119.6 surfaces a second, 57.9 presented, brightest 253, 92% lit).
- **Read again on the fix, all eight app lines are green** (a second locked job the same afternoon, the
  projector at 3840 x 2160 and 60 Hz at its start and end): `the wall is fed at the plate's own pixels —
  surfaces 1326x684, the plate's box 1326x684`; `in 10 s: 1200 surfaces (120.0/s), frames through the door
  0, bad 0`; `presented 599 (59.9/s), repeats 0, dropped 601, GPU errors 0, pool full 0`; `3840x2160
  rgba16float, brightest 238, 92% lit`. A 64 s hold beside it presented 59.4 a second with 18 repeats, so
  the 53.6 to 55.1 of the first hold was that hold's, not the wall's ceiling. All 39 `plate walls` lines
  were green there.
- **The other red lines of that Mac's `npm run macshell` are the base's.** With the projector plugged in,
  13-native-6b-27's branch alone read 322 of 336 with fourteen red; this branch merged with it read 362 of
  375 with thirteen red, the same lines but one (`every projector closed by the app is gone`, red in the
  first run here and green in the second, so it flickers). No line was red here and green on the base
  (13-native-1h-14).
- Not read: the mode change (no tool on that Mac to switch modes from a script), HDR, and the eye
  beside the web view's wall (`docs/plan/needs/13-native-1h-13-mbp.md`).

## Found

- **13-native-1h-2** (M, next, the owner's first complaint): the wall shows the plate at the size and
  shape of the laptop's canvas box, fitted inside the projector's screen. Written before the reading as
  "more pixels than 1080p"; read on the show Mac it is fewer: 1326 x 684 in a 1440 x 830 point window,
  enlarged 2.9 times to 3840 x 1981 with bars above and below, soft to the eye. A second target in the
  helper, drawn at the wall's own size from the same engine state, is the real 4K wall; it costs a second
  plate pass each frame (or the one pass at the wall's size, shown smaller on the laptop), so it wants its
  own reading at 4K. Until it lands, a larger plate box on the laptop is a larger source on the wall
  (unread).
- **13-native-1h-3** (S): the helper's frames are asked on the laptop screen's clock (120 a second on the
  show Mac); a projector at 60 or 30 shows every second or fourth and the wall counts the rest as
  `dropped`. Harmless to the picture, but it is GPU work nobody sees: ask at the slower of the two clocks
  while a wall is open, or let the performer choose which screen leads. Read on the show Mac: 7771 of
  14250 surfaces dropped at the 60 Hz wall in two minutes, and about 4.5 refreshes a second repeated the
  frame before (53.6 to 55.1 new frames of 60), which a helper paced by the wall's clock would not.
- **13-native-1h-4** (S, with the reading): the pool is `inFlight + 3` surfaces, sized for one wall. With
  two walls each holding what they show, read `busyWaits` in the reading; if it climbs, the pool takes one
  more surface per wall. Read: `busyWaits` 0 and pool full 0 over two minutes with both walls up.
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
- **13-native-1h-11** (S): `ShowWindow.swift` passed the 40 KB warning line (40.3 KB) with this; its Metal projector door is the
  part to move out next (a pure move, its own PR).
- **13-native-1h-12** (S): the in-app wall line runs only where `CG_DAWN_NODE` names a dawn.node. The Mac that builds a pull
  request has none (13-native-6b-14h), so until one does, the show Mac's `npm run macshell` is the only
  place the line is read.
- **13-native-1h-13** (M, before the show): the laptop's own plate shows no picture in a screen capture while the
  app plays the plate under the page, though the layer there counts 60.0 presents a second, showing, 0 GPU
  errors. Three captures in one job on the show Mac: the plate in its own window is lit in the capture (box
  mean 52.4 of 255, brightest 251, the same as the app's own picture of that surface at 50.6), so a capture
  does see a Metal plate layer. Under the page, 42 s after launch, the box held the page's own opening
  splash ("Starting the graphics"), opaque over the plate (mean 33.7); with the show sent to the wall and
  the splash gone it was black (mean 11.3, brightest 216 from the hint's white words), as in the first
  hold. Read in the code, not run: the splash leaves when the page's own frame takes it
  (`src/engine/frame/present.ts`) or at its 60 s cap (`src/lib/intro.ts`), and under the helper the page
  draws no frame, so it stands a minute over the plate; let the helper's `ready` take it down. Why the box
  is black after that is not known: the page may paint the box, or a capture may miss a half-float layer
  under a web view (the own-window layer was 8-bit). No run without a wall was had, since with a projector
  plugged in the app opens the wall by itself. The owner's eyes on the laptop beside a lit wall, or a
  photograph of it, settle which (`docs/plan/needs/13-native-1h-13-mbp.md`).
- **13-native-1h-14** (M): with a projector plugged in, `npm run macshell` on the show Mac is red on fourteen
  lines that are not the wall's, on the base as on this branch (322 of 336 on 13-native-6b-27's branch, 362
  of 375 here, none red here and green there): Record's take (0.0 s), the Show menu, a projector the page
  opens, "Make it full screen" twice, one `screenschange`, projectors closed by the page and by the app
  (this one flickers), the show's rate above 60 twice and with the copy running, the app's answers to the
  page, the saved take to ffprobe, the View menu's choice with "nothing open yet" (it read open true).
  They read as lines written for one screen: every launch puts the show on the second screen by itself.
  The projector thread's change that keeps check launches on the laptop unless `CHROMAGLASS_WALL=1` is
  set should turn most of them green; read them again after it, and give this check's app lines that word.

## Notes

- **13-native-1h**: the second screen under Metal is now drawn from the helper (what its notes asked for),
  read lit on the projector and with every `plate walls` line green on the show Mac (above). What it left
  is in the rows above: sharpness first (13-native-1h-2), the laptop's own plate beside the wall
  (13-native-1h-13), and the mode change, HDR and the eye beside the web view's wall, still unread.
- **13-native-6g-2**: `macshell` now has one launch under `CG_METAL_PLATE=1` (the wall's), which reads the
  helper's plate through the app's own counts and never through a page canvas; the pattern its other
  lines can follow.
- **13-native-1c, -1e**: both are about the page-fed wall's read through the CPU, which the show no
  longer uses once this reading is in.
- **54r-0e**: the black wall of the 2026-12-24 dry run had two causes, the helper that failed at open on
  the show Mac (13-native-6b-27, its own pull request) and this gap; with both in, a default launch should
  light the wall.
