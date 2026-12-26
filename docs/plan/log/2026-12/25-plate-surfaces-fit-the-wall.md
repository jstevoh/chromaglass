# The laptop beside a 4K wall: a clean small picture, a surface to spare, and the right refresh rate

Ships: 13-native-1h-2b, 13-native-1h-2j, 13-native-1h-4, 13-native-1h-9

Since 13-native-1h-2 the plate is drawn at the projector's 3840 x 2160 while a wall is up, and the
laptop shows the same surfaces. Four things around that were left over, all found by reading.

**The laptop's smaller picture (1h-2b).** The laptop's box is about 1326 pixels wide, so each of its
pixels stands for 2.9 of the plate's, and it read one linear tap, two pixels, for each. 1188 of every
3840 columns were never read: a bright thread one pixel wide shows at some places and is missing at
others, and blinks as the liquid carries it. Making an image smaller is what a lens does, and a lens
puts all the light from a patch of the subject into its patch of the image, so each pixel is now the
average, in linear light, of the area it covers (`native/metal/CGWallShrink.h`). Not a mip chain: 2.9
lies between two of its halves. The rule is one header, compiled as C++ by the check and handed to
the Metal compiler as text from the same lines. `npm run wallshrink`, 3840 to 1326: columns lost 1188
before, 0 after; a bright pixel's light 0 to 2.9 times its own before, 1 after; one-pixel stripes swing
0.99 before, 0.309 after, which is the honest answer for a window 2.9 wide and not flat grey.

**A surface for each wall (1h-4).** The plate's pool was `inFlight + 3`, sized for one wall. The
reading of 1h-4 found no wait, but 13-native-1h-2n has since let two frames wait on the projector's
wall. With one in flight and three held by the wall (the laptop's is the newest of them) four are taken,
a take still copying one makes five, and the helper has none to draw into. The pool is now `inFlight + 2` and one for each
wall (core `PlateWalls.pool`): five as before, six while a wall is up, 66 MB more at 4K half-float.

**The rate of the screen a wall is on (1h-9, and 13-native-1h-2n-1).** A wall was told its refresh
rate once, when made. A window carried from a 120 Hz screen to a 60 Hz one, or a projector put into
another mode, kept being counted at the old rate, and every refresh of the slower screen read as one
skipped. `CGMetalWall.refreshRate` can be set again, and `WallRate.swift` sets it when the window
changes screen or a display changes mode. Not from the layout pass: neither case need change a size.

**What a take is stamped with (1h-2j).** A take read the laptop screen's top rate, 120, while a 60 Hz
wall asked for the frames. The recorder shared its bits over twice the frames that came and set its
keyframes twice as far apart in time as meant; the frames' own times were right. It now takes the rate
of the link that is asking (core `PlateClock.rate`, the same test of silence as the asking).

`npm run macshell -- --core`: 457 of 457; red on the sources before this, the probe not knowing `pool`.

## Found

- **13-native-1h-9a** (S): `WallRate` is set up for the plate under the page and for the projector's
  wall. A plate in its own window (a measuring run) and the Preview plate keep the rate they opened
  with. Neither is on a show's screen.

## Notes

- **13-native-1h-2n-1**: shipped here, as 1h-9.
- **13-native-1h-2m**: nothing left to build. The half size was the governor's ladder, fixed with
  13-native-1h-2n and held by `npm run rungsreturn`; its reading is step 3 of
  `docs/plan/needs/13-native-1h-2n-mbp.md`.
- **13-native-1h-2m-1**: two clocks asking is ruled out by reading: closing the wall takes the wall's
  `onRefresh` away and gives the asking back in the same call. The dropped frames are still unexplained.
- **13-native-1h-2b**: not read on the show Mac beside a lit wall; `docs/plan/needs/13-native-1h-2b-mbp.md`.
