# The plate is drawn at the projector's own pixels while a wall is up

Ships: 13-native-1h-2

The owner, at the projector on 2026-12-24: "it seems pretty grainy", "this looks old". 13-native-1h put the
Metal plate's own frames on the wall, and its reading on the show Mac said why the wall was still soft: the
helper draws at the size of the plate's box in the laptop's window, so a 3840 x 2160 projector was shown
1326 x 684 enlarged 2.9 times with bars above and below. This is 13-native-1h-2, the item that reading
wrote: while a wall is fed by the plate, the plate is drawn at the wall's size.

What changed, in the order a frame meets it:

- **The wall names its whole size.** A wall fed by the plate had no stage (the page-fed wall's stage is two
  thirds of the screen inside 1920 x 1080, the price of reading frames back through the page; the plate's
  frames are surfaces handed over, so that price is not paid). `MetalProjector.stage` now answers, for a
  plate-fed wall, the screen's points times its scale, held to even sides and a longest side of 8192 (core
  `PlateStage.wall`). On the projector of the reading that is 3840 x 2160.
- **The page passes it on as for any wall.** `stageMoved` and `openMetalProjector` (`src/lib`) no longer
  leave a plate-fed wall out, so the engine is told the stage by its own command, the one a page-fed wall
  and the web view's wall already use. Nothing new crosses the page.
- **The app makes the surfaces at the stage.** `DawnPlate` reads the stage command as it goes by to the
  helper (core `PlateStage.word`), makes its surfaces at the stage's pixels and not the box's
  (`PlateStage.pixels`), and sends one `resize` naming those pixels beside the box. The engine's own stage
  rule sizes its canvas to the stage, so the helper's guard (canvas against surfaces) holds as it did.
  When the wall goes the stage is lifted and the plate is back at its box.
- **The surfaces' size is not the size drawn, and the wall now says both.** The engine's stage rule (14c-4k)
  opens a stage of more than 2880 x 1620 pixels at three quarters each way, and the governor climbs to the
  whole stage when frames hold 60 Hz with room to spare, or falls to half when they do not; the helper's
  last pass draws the canvas up over the surface. So on the 3840 x 2160 projector the surfaces are 3840 x
  2160 and the plate opens at 2880 x 1620 enlarged 1.33 times, where it was 1326 x 684 enlarged 2.9 times.
  Whether it then climbs to 3840 x 2160 is the governor's, on the show Mac, and is not read yet. The
  helper says its canvas with every frame, the plate hands it to the wall before the surface
  (`PlateFeed.drew`), and the wall's stats keep the last size drawn and the smallest (`drawn`,
  `drawnLeast`), so a reading can no longer call a wall "at its own pixels" on the surfaces alone.
- **The laptop's plate** shows the same surfaces, made smaller, in the stage's shape inside its box (the
  page gives a staged canvas `object-fit: contain`, and the Metal layer letterboxes the same way). One
  plate pass a frame, not two: the second target the item's first note offered would have doubled the
  plate's GPU time to save the laptop a downscale.
- **A mode change is followed** by the chain that already existed: the wall's window tells the page its
  stage changed, the page tells the engine, the app makes new surfaces. A projector of another size is the
  same chain at open.

The solver's grid is not touched. What is drawn at the wall's size is the plate's display pass (the optics
of the plate, per wall pixel, reading the liquid's fields); the liquid's own detail is still the grid's.
When the governor steps the stage down under load, the rung is a share of the wall's pixels and the
engine's last pass draws it up onto the full surface, as on a page-fed wall. Five surfaces a set (two in
flight and three), each 66 MB in half float at 3840 x 2160 or 33 MB in 8 bit: about 330 MB or 165 MB held
while a 4K wall is up, against 36 MB at the box's size.

Measured in a cloud session (no AppKit there, so `DawnPlate.swift` and `MetalProjector.swift` are compiled
by this pull request's Mac job, and the wall itself is the show Mac's):

- `npm run macshell -- --core`: 277 lines before on 13-native-1h's branch, 319 with 13-native-6b-27's and
  this entry's, all green. New: `plate stage:` (which line is a stage, the pixels of a box under one, the
  stage a wall names, the reading's own numbers among them), eight `plate stage, the app:` pins on the
  wiring in `DawnPlate.swift` and `MetalProjector.swift` that no cloud session compiles, a plate-fed wall
  told a stage on a size change and at first, and the wall's judge on nineteen wrong walls where it had
  fourteen (a wall fed at the plate's box and enlarged, and a wall whose surfaces are its own size while
  the engine drew half of them each way, are now among them).
- `npm run enginehelper -- --size-only`: the helper opened at a 480 x 300 box, told a stage of 640 x 360
  with surfaces of that size, drew eight frames with an engine canvas of 640 x 360 and a read frame of 640
  x 360 that is a look (both held to the stage's own pixels, not to its shape); lifted and turned, it drew 300 x 480 again; one open, two resizes, one device, no
  fault. The control, the same stage with surfaces left at the box's size, is refused by the canvas guard
  ("the engine sized its canvas 640×360, past the surface's 300×480").

One skeptic pass read the changed checks and found three holes, all closed before the first push. The
in-app size line compared the surfaces with the wall and so would have passed a wall drawn at half size
and stretched: it is renamed for what it reads, and a second line holds the smallest canvas the engine
drew to three quarters of the wall each way (the stage rule's opening share; a wall that falls to the
half rung is red, which is the reading this item wants to know about). Five mutants of the stage's wiring
in the two AppKit files stayed green: the eight pins. The helper's stage bar held the canvas to the
stage's shape only: it holds the size.

Read on the show Mac with the owner's projector at 3840 x 2160 and 60 Hz, 2026-12-24, on this entry's first
push (the app's half compiled clean there, core 319 of 319):

- **The wall is fed its own pixels.** Surfaces 3840 x 2160, one to one, no bars, half float, 0 GPU errors,
  100% lit, where the base fed 1326 x 684 through MetalFX to 3840 x 1981 with bars. The 42 `plate walls`
  and 28 `plate stage` lines of the whole `npm run macshell` are green there (393 of 406; twelve of the
  thirteen red lines are the base's, 13-native-1h-14, and one is new, 13-native-1h-2k below).
- **The engine does not hold them.** The canvas read 3840 x 2160 from the reading's first sample to 20
  seconds, 2880 x 1620 at 25 and 1920 x 1080 from 30 seconds to the end of a 90 second run, and the
  status bar went from "95% speed to hold 60 fps" to "Auto, scaled to 384² to hold 30 fps, 50% pixels".
  Over the first ten seconds: 119.2 surfaces a second in, 57.4 presented, 618 of 1192 dropped (a 60 Hz
  wall shows every other one). Over the 90 seconds: 107.3 in, 48.8 presented, 969 repeats; the base's 30
  seconds at the box's size read 119.5 in, 59.0 presented, 15 repeats. The helper's GPU time for a 3840 x
  2160 frame is 7.70 ms, and its busy waits 0. So the picture promised is on the wall for twenty seconds,
  and then the wall is softer than promised and slower than the base. The opening share (2880 x 1620) of
  the paragraph above was not seen: whether the helper skipped it or climbed past it before the first
  sample is not known.
- **Why, as far as it is read (13-native-1h-2h).** The plate's frames were asked on the laptop's refresh,
  120 a second, and the wall shows 60. A 7.70 ms frame is 92% of a 120 Hz refresh before two layers
  present it, so the engine's governor, which judges the screen's rate from its own frame intervals, saw a
  120 Hz screen it could not keep and gave up pixels, then the step rate, then the grid, for a rate half
  of whose frames the wall dropped anyway. This is the reading's numbers and the governor's rule read
  together; it is not yet proven by a second reading.
- **What this entry's second push changes.** While a wall is fed by the plate, the wall's own refresh asks
  for the frames and the plate's own is silent (core `PlateClock`, `PlateFeed.clock`, `DawnPlate.feedWall`
  and `tick`): on this projector 60 asks a second, each with 16.7 ms for a 7.70 ms frame, and every frame
  drawn is one the wall shows. The laptop's plate then shows 60 new frames a second on its 120 Hz panel
  while a wall is up, which is the price: the audience's screen sets the pace. A fed wall whose link has
  said nothing for a quarter second (asleep, unplugged, its window not yet on a screen) hands the asking
  back to the plate's own refresh until it is heard again, so a dead wall never stops the laptop's plate.
  `npm run macshell -- --core` is 333 of 333 with it in a cloud session: eight `plate clock:` known
  answers over a made second of both links (no wall 120 asks from the plate's own and 0 from the wall's; a
  fed 60 Hz wall 0 and 60; a wall whose link stops at half a second 31 and 30; heard again 12 and 40;
  never heard 89 and 0; the wall gone at half a second 59 and 30; a 30 Hz wall 0 and 30) and six pins on
  the two AppKit files, which no cloud session compiles.
- **The grain is not all size.** In the stills at true 3840 x 2160 the edges of the liquid's blobs stand in
  square steps of about eight wall pixels: one cell of the 512 grid is 7.5 wall pixels wide. Drawing the
  plate at the wall's size sharpens the plate's optics and shows the grid's cells more plainly than the
  soft enlargement did (13-native-1h-2i).
- **The laptop's plate** captured black in every still while the wall was up, as on the base
  (13-native-1h-13); a capture cannot say whether the eye sees it.
- **A mode change** was not read: the show Mac has no tool to change the projector's mode from a script.

**The second reading, the same afternoon, on the second push** (the same Mac and projector, 3840 x 2160 at
60 Hz at the start and the end, one locked job, the laptop left alone):

- **It compiles.** `swift build` clean with no change, the two AppKit files included; the core check 333 of
  333 there; all 42 `plate walls`, 28 `plate stage` and 14 `plate clock` lines green in the whole
  `npm run macshell` (406 of 420; the 14 red are the first reading's 13 names and one more that was red
  on the base that afternoon, a take recorded by the page's own Record key).
- **The wall holds its size.** Over 90 seconds the engine's canvas was 3840 x 2160 at every five second
  sample and `drawnLeast` was 3840 x 2160 (first reading: 1920 x 1080 from 30 seconds on). The grid stayed
  512. The status bar read "Running at 94% speed to hold 60 fps" at every sample and never said it scaled
  the grid or the pixels.
- **The rate.** 58.9 surfaces a second reached the wall (first reading 107.3), 57.9 presented a second
  (48.8; bar 57), 93 repeats and 93 dropped in 90 seconds (969 and 5265), no GPU error, pool never full.
  Per five seconds: 57.8 to 59.6 surfaces a second, 55.4 to 59.4 presented, 1 to 11 repeats. The plate's
  own report: 59.2, 59.0, 58.4 frames a second on a 16.67 ms clock, `busyWaits` 0, and 8.86 to 9.21 ms of
  GPU a frame (7.70 ms in the first reading's opening seconds). The app's ten second wall lines: 589
  surfaces, 573 presented (57.3 a second), 16 repeats, canvas last and smallest 3840 x 2160, lit 100%.
  So the cause named above is the cause, and the wall shows a new frame on about 58 of every 60
  refreshes, not yet on every one (13-native-1h-2n).
- **The laptop while the wall is up.** Its layer runs at 120 Hz, takes the 3840 x 2160 surfaces and shows
  them 1216 x 684 inside the 1326 x 684 box: about 1185 presented and 1215 repeats in 20 seconds (each
  frame shown twice, as the rule intends), 0 dropped, 0.34 ms of GPU. So the laptop's layer is not what
  cost the first reading its size. The box still captures black (13-native-1h-13).
- **After the wall closes** the plate's own refresh asks again: 119.3 and 120.0 frames a second at 24 and
  44 seconds after the close. Two things seen there and not explained (13-native-1h-2m): the canvas stood
  at 663 x 342, half the box each way ("50% pixels"), at 4 and 24 seconds after the close and was back at
  1326 x 684 by 44 seconds; and the laptop's layer presented 1202 frames and dropped 1199 in 20 seconds,
  every other one.

Still not measured: a mode change with a plate-fed wall up, in the app
(`docs/plan/needs/13-native-1h-2l-mbp.md`), and the laptop's plate by eye (13-native-1h-13's own need).

## Found

- **13-native-1h-2b** (S, before the show): the laptop's layer makes a 3840 x 2160 surface about three
  times smaller with one bilinear tap, which skips two pixels in three and can shimmer on fine moving
  detail. If the reading shows it, the wall layer wants a downscale that averages (a mip chain, or a
  half-size step first). Unread.
- **13-native-1h-2c** (S, before the show): the pointer under a staged plate. The plate is now shown in the
  stage's shape inside its box, with bars where the box is another shape; the engine is still told the
  box (`rect`), as a staged page is, but a finger near a bar on the native plate has not been read on the
  touch screen.
- **13-native-1h-2d** (M): a lowered stage rung on a plate-fed wall is drawn up by the engine's last pass
  (bilinear), where the page-fed wall has MetalFX. The plate's own layer could take the rung's size and
  let MetalFX's spatial scaler do the enlargement, as `--upscale` already does for the plate's window.
- **13-native-1h-2e** (M): the grid under a 4K wall. The liquid's detail on the wall is the solver grid's
  (a cell of a 512 grid is seven wall pixels wide). What grid the show Mac holds at 60 new frames a second
  with the plate drawn at 3840 x 2160 is a reading, and the governor's choice between a larger grid and a
  higher rung under a wall is not yet anyone's decision.
- **13-native-1h-2g** (S, before the show): the stage's opening share under the native plate. Answered in
  part by the reading: the helper drew 3840 x 2160 from the first sample, at 7.70 ms of GPU a frame, so a
  stage fed to the helper can open whole; it did not hold it while frames were asked 120 times a second
  (13-native-1h-2h). Closed by the second reading: with the wall's clock it opened whole and held 3840 x
  2160 for 90 seconds at 8.9 to 9.2 ms of GPU a frame.
- **13-native-1h-2h** (S, before the show): a plate-fed wall fell from 3840 x 2160 to 1920 x 1080 and a 384
  grid inside 30 seconds and never climbed back, with frames asked on the laptop's 120 Hz refresh for a
  wall that shows 60. This entry's second push asks on the wall's refresh, and the second reading closed
  it: 3840 x 2160 at every sample over 90 seconds, grid 512, 57.9 presented a second. Still true and
  unbuilt: a governor that has stepped down under a wall does not climb back by itself.
- **13-native-1h-2i** (M, before the show): square steps of about eight wall pixels along the edges of the
  liquid at true 3840 x 2160, one solver cell (512 across 3840). The plate's display pass samples the
  liquid's fields per wall pixel, so the steps are in how a field is read between cells (nearest, or a
  threshold taken before the interpolation), not in the size drawn. Find which field and read it smoothly
  between cells; this is the "upscale honestly" half of the item and the larger part of "grainy" once the
  size is right. With 13-native-1h-2e (the grid under a 4K wall).
- **13-native-1h-2j** (S): takes recorded while a wall clocks the plate. The helper's take reads the
  laptop screen's frames a second; under a 60 Hz wall the plate now draws 60, so a take started with a
  wall up may be stamped at the wrong rate. Unread.
- **13-native-1h-2k** (S): one new red line in the whole `npm run macshell` on the show Mac with the
  projector plugged in: "every projector closed by the app is gone, the one in macOS's full screen after
  it has left it". Green on the base in the same hour, red again in the second reading. Not looked into:
  whether the larger surfaces slow the close, or the line races a wall that now takes longer to leave
  full screen.
- **13-native-1h-2l** (S): a mode change with a plate-fed wall up is covered only by its known-answer
  lines; the show Mac has no script tool for changing a display's mode, so the in-app reading waits for
  one (or for the owner's hand on the Displays pane): `docs/plan/needs/13-native-1h-2l-mbp.md`.
- **13-native-1h-2m** (S): the laptop's plate after a plate-fed wall closes. For up to 44 seconds the
  canvas stood at half the box each way (663 x 342, "50% pixels") before it returned to 1326 x 684, and
  the laptop's layer presented every other frame (1202 presented, 1199 dropped in 20 seconds at 120
  frames a second in). Whether either is new with this entry was not read on the base. Not the show's
  picture (the wall is up for a show), so after it.
- **13-native-1h-2n** (S, before the show): the last two frames a second. A fed 60 Hz wall gets 58.9
  surfaces a second and repeats a frame about once a second (93 in 90 seconds) with 9 ms of GPU in a
  16.7 ms refresh and `busyWaits` 0, and the status bar reads "94% speed to hold 60 fps". Find which ask
  goes unanswered (a draw that crosses a refresh, or the wall's link and the helper's answer a hair out
  of step) before spending pixels on it.
- **13-native-1h-2f** (S): about 330 MB of surfaces are held while a 4K half-float wall is up. An SDR
  projector does not need half float; the wall's format could follow the wall's screen and not the
  laptop's (with 13-native-1h-5).

## Notes

- **13-native-1h-2**: shipped. The wall is fed its own 3840 x 2160 pixels on the show Mac and holds them
  (second reading: 90 seconds, 57.9 presented a second of 60). The second target its note offered was not
  built: one pass at the wall's size, shown smaller on the laptop.
- **13-native-1h**: its in-app size line asked for surfaces within two pixels of the plate's box, and was
  read green on the show Mac at that bar; the bar is now the wall's own drawable size, with a second line
  for the size the engine drew. Read green at the new bar on the show Mac in this entry's second reading
  (surfaces and canvas 3840 x 2160, 573 presented in 10 seconds).
- **13-native-1h-13**: the laptop's plate under a wall is now a wall-size surface made smaller, so the
  black box of its captures is to be read again on this change, not on the old one.
- **13-native-6b-14b**: a backing-scale change while a stage is set makes no new surfaces when they still
  fit (the stage's pixels do not depend on the laptop's scale); the helper is not told the new scale until
  the next box change.
