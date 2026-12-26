# A lowered plate is enlarged by the wall's own scaler, not by the plate's last pass (13-native-1h-2d)

Ships: 13-native-1h-2d, 13-native-1h-2g

Under a projector wall the plate is drawn at the wall's own pixels, 3840 x 2160 on a 4K projector. When a
frame costs too much, the governor steps the drawing down to three quarters or half of that each way. The
surfaces handed to the wall stayed at 3840 x 2160, so the engine's last pass had to enlarge the smaller
picture into them with a plain bilinear read, and the wall's own enlarger (MetalFX's spatial scaler, which
the page-fed wall has always had) was handed a full-size surface and had nothing to do. The picture went
softest at exactly the moments the plate was working hardest.

Now the surfaces follow. A lowered size held for 120 frames in a row (two seconds at 60 Hz, just past the
governor's 1.5-second wait between two steps down, so at 60 Hz a size passed through on the way lower does
not buy its own set; at 120 Hz it is one second, and may) makes the surfaces that size, the engine draws into them one to one, and the wall's scaler does
the enlarging. When the governor climbs again the canvas is larger than its surfaces: the helper answers
those frames as kept, leaves the surface alone, and the larger set is made at once, so the wall holds its
last good frame for a few refreshes and never shows a cropped or squeezed one. Another wall, another mode,
no wall, or an engine that opens forgets the size and starts from the whole stage. The Preview's plate and
a plate with no wall never follow it.

A film being recorded keeps one size from its first frame to its last, so each surface is now drawn over the
whole of the film's frame, and a film begun while the size is lowered, or just as it climbs back, is made at the stage's full size.

The wall also counts the frames it never got because the canvas had climbed past the surfaces (`outgrown` in
its report). Everything else it reports comes with a frame it did get, so a wall left standing on small
surfaces would otherwise have read as a good one; its judge allows half a second of them.

Measured, all without a projector:

- `npm run macshell -- --core`: the rule on known answers (17 lines), six pins on the app's wiring, and the
  wall's judge on two good walls and twenty-four wrong ones.
- `npm run enginehelper -- --size-only`, the real helper on software Vulkan, surfaces read back: before the
  surfaces follow, a 320 x 180 canvas is drawn up into a 640 x 360 surface; after, surface and canvas are both
  320 x 180, a quarter of the pixels, with the picture still lit. With the canvas climbed past them, 6 frames
  are answered as kept, none is drawn past the edge and the surface's bytes do not change; larger surfaces
  bring 640 x 360 back. One engine opened, one device, no GPU errors. The control sends the same small
  surfaces without the new word and gets the fault it should.
- The Mac app compiles and links in a debug build.

Not measured: the picture on a real wall, and whether MetalFX's enlargement of a moving liquid looks better
than the bilinear one to the eye. That is `docs/plan/needs/13-native-1h-2d-mbp.md`. There is no phone version
because nothing here has a control: it is what the Mac app hands a projector.

## Found

- **13-native-1h-2o** (S, after the show): a still saved while a lowered size is held has the lowered size's
  pixels, not the wall's (1920 x 1080 at the half rung of a 4K wall), because a still is the surface itself.
  A film is held to the stage's size; a still could be enlarged the same way, or drawn once at full size.
- **13-native-1h-2p** (S, after the show): `SurfaceStreamer.swift` was not read against surfaces that change
  size under a live output. No show streams before the public launch, so nothing depends on it yet.

## Notes

- **13-native-1h-2d**: shipped in code. The wall reading is owed (needs file above).
- **13-native-1h-2e**: the grid a show Mac holds under a 4K wall stays a reading, asked for in the same
  sitting (step 4 of the needs file). The choice itself (a larger solver grid or a higher drawing size when
  there is time to spare) is recorded as open: this change makes a lowered drawing size cost less sharpness,
  which is an argument for spending spare time on the grid, but nothing has been measured that decides it.
- **13-native-1h-2g**: answered by the second reading already in its text (opened whole at 3840 x 2160 and held
  it for 90 seconds at 8.9 to 9.2 ms of GPU a frame), and closed here.
