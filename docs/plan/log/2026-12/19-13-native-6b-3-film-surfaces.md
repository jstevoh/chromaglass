# 13-native-6b-3: a film reaches the Dawn helper as IOSurface frames

Ships: none

**13-native-6b-3.** The Dawn helper (`scripts/dawnplate-host.mjs`) drew only the solver: a film
the desk plays never reached it, so the Metal plate could not show films. Now a film frame crosses
as a picture that names a surface instead of carrying pixels: `{type:'picture', use:'film',
picture:{kind:'surface', id, width, height}}`. The engine's worker asks an opener for a texture
(`makeWorkerPictures(state, acts, surface?)`, `runEngine(…, surface?)`), the frame's draw blits it
into the film's source (`plate.setSourceTexture`), and the helper's opener
(`scripts/dawnplate-film.mjs`) imports the surface on the helper's own device with
`dawn.importIOSurface(…, 'bgra8unorm')`: no CPU copy. Imports are kept in a small LRU (12, the
film-keep rule: memory stays flat whatever the film's length), and a lost device reimports them on
the new one (the 6b-11 pattern). `film` now crosses the Mac wire as a worker word.

On the Swift side, `FilmFrames.swift` plays the file with AVPlayer and an
`AVPlayerItemVideoOutput` asking for 32BGRA, IOSurface-backed, Metal-compatible buffers; the Dawn
harness (`--dawn-plate … --from-page --film <path>`) pulls the frame for each display link's target
time and names its IOSurface to the helper. Its report gives the source's counts (named, idle,
decoder drops, loops) and the helper's (drawn, skipped, age mean and max, held, imports,
reimports). This is the debug harness only: the desk's film file does not reach it yet, and it stays
behind View -> Plate Drawn by Metal (off).

New check `npm run helperfilm` (cloud, stand-in surfaces of one colour each): the grab's centre patch
reads each film's colour within 24 levels against a control over 80 away; 30 of 30 frames drawn and
a forced drop counted, and none failed at the blit (drawn is counted when the plate's blit
succeeds, not when the surface opens); after 16 surfaces exactly 12 held, 5 evicted, and the
newest kept (drawn again with no import) while the oldest is gone (drawn again with one); after a
lost device the film draws on the new device with one reimport. Measured: green 0.1, yellow 0.3,
cyan 0.1 levels off; age mean 35.3 ms, max 273 ms on llvmpipe; no faults; 30 s.

## Found
- **13-native-6b-3b** (M, open): the desk's film (its file and its transport: play, pause, seek, rate) drives
  `FilmFrames` in the app, not only the `--film` harness flag (L1, after 6c). Until it lands the
  harness's `--film` mode holds back the page's own `film` lines (their `kind: none` would close the
  frames); once it lands, the page's line is the one that decides.
- **13-native-6b-3c** (S, open): a film frame makes one small picture object per frame on the worker; pool it if
  the frame-loop rule's per-frame audit flags it.
- **13-native-6b-3d** (M, open): 10-bit and HDR films (`kCVPixelFormatType_64RGBAHalf` → `rgba16float`) for the XDR
  and projector shows; today the output asks for 8-bit BGRA.
- **13-native-6b-3e** (M, open): camera (AVCaptureSession) and a window (ScreenCaptureKit) as IOSurface sources by
  the same picture message.

## Notes
- **13-native-6b-3**: the cloud half is done (this PR); the item stays open until the MBP reading in
  docs/plan/needs/13-native-6b-3-film-mbp.md lands, and that PR ships it.
- **13-native-6b-3**: the helper's `skipped` (named, never drawn) leaves out frames named while the
  film was off (`skippedOff`), but frames named while a lost device was being rebuilt still mostly
  land in `skipped` (the cloud run: 25 skipped, 1 counted as lost), because the helper's own
  device-lost signal resolves after the worker has already closed most of them. The check asserts
  only deltas over windows with no loss, and the MBP's 60 s reading has none, so the drop count
  it asks for is clean; split them properly if a soak with losses needs the number.
- **13-native-6b-3**: the Swift was written in the cloud and never built; whether an
  AVPlayerItemVideoOutput pool honours `kIOSurfaceIsGlobal`, so that the helper's IOSurface lookup by
  id finds it, is the first thing the MBP reading answers (docs/plan/needs/13-native-6b-3-film-mbp.md).
