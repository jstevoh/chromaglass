# The plate is drawn at the projector's own pixels while a wall is up

Ships: none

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

Not measured: sharpness to the eye, the size the engine holds on the 4K wall (it opens at 2880 x 1620), frames a second at 3840 x 2160 on the 60 Hz projector (the bar is a
new frame on every refresh; 13-native-1h read 54 a second at the box's size), the laptop's plate while the
wall is up, and a mode change in the app. Those are `docs/plan/needs/13-native-1h-2-mbp.md`.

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
- **13-native-1h-2g** (S, before the show): the stage's opening share under the native plate. A 3840 x
  2160 stage opens at 2880 x 1620 by a rule written for the page's canvas in a browser (14c-4k), and
  climbs only if the governor finds room. Read on the show Mac whether the helper reaches and holds 3840
  x 2160 at 60 new frames a second (`drawn` and `drawnLeast` in the wall's stats say it); if it does from
  the first frame, let a stage fed to the helper open whole; if it cannot, the honest wall is the three
  quarter rung with 13-native-1h-2d's MetalFX in place of the bilinear enlargement.
- **13-native-1h-2f** (S): about 330 MB of surfaces are held while a 4K half-float wall is up. An SDR
  projector does not need half float; the wall's format could follow the wall's screen and not the
  laptop's (with 13-native-1h-5).

## Notes

- **13-native-1h-2**: built and checked where a cloud session can; open until the show Mac's reading
  (`docs/plan/needs/13-native-1h-2-mbp.md`). The second target its note offered was not built: one pass at
  the wall's size, shown smaller on the laptop.
- **13-native-1h**: its in-app size line asked for surfaces within two pixels of the plate's box, and was
  read green on the show Mac at that bar; the bar is now the wall's own drawable size, with a second line
  for the size the engine drew, so the eight app lines are owed a new reading on this change
  (`docs/plan/needs/13-native-1h-2-mbp.md`; 13-native-1h's own need file was closed by its reading).
- **13-native-1h-13**: the laptop's plate under a wall is now a wall-size surface made smaller, so the
  black box of its captures is to be read again on this change, not on the old one.
- **13-native-6b-14b**: a backing-scale change while a stage is set makes no new surfaces when they still
  fit (the stage's pixels do not depend on the laptop's scale); the helper is not told the new scale until
  the next box change.
