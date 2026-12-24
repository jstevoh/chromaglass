# 13-native-6b-27 and 6b-25: the plate under the page opens and draws at 1326 px, read on the MacBook Pro

Need: mac
Mac: mbp
Item: 13-native-6b-27, 13-native-6b-25
Run: `swift build` in mac/ and `npm run macshell` (its core lines need only Swift), then under maclock, the window in front, on a scratch data folder (`CHROMAGLASS_USER_DATA=<folder>`): a plain launch of the debug app left 30 s, reading `$TMPDIR/chromaglass-plate.json` (`frames`, `ready`, `errors`, `under`, `resizes`, `surfaceRow`); then `--dawn-plate <out.json> --under-page --sdr --seconds 20` at the same window size, reading `<out.json>`; each at the commit before this PR and at its merge
Waits: the readings of the page-driven plate's speed under the page (13-native-6c, 13-native-6c-2) and the projector test, which both need the show's own path to open
Added: 2026-12-24

What the cloud ran: the nine `platesurfaces` and source lines in `npm run macshell -- --core` (255 of
255 ok; against main's plate source 6 ok and 3 FAIL). What it cannot do: compile the app's Swift,
make a surface, or start the helper on Metal. So whether the plate opens is read here.

Before, already read three times on the MacBook Pro at the commit before this PR, the window at its
first size (a canvas box of 1326×684 px): 0 frames, `under` true, and the helper's fault
"importIOSurface: no IOSurface 250 (made without kIOSurfaceIsGlobal?)" at `openSurfaces` (280 in the
other two launches); the engine's `open` sent at 0.66 s, the fault at 1.90 s, 2 boxes sent by then,
the helper alive at 30 s and the stage on "Starting the graphics". One more launch at that commit is
enough if the three are taken as the before.

After, expected: `ready` set, `frames` well above 0, no "no IOSurface" line in `errors`, and
`surfaceRow` a multiple of 16: 10608 at 1326 px in half float (1326 × 8, already a multiple), and
with `--sdr` the next multiple the system gives above 5304 (5312 if it rounds to 16). Before the
fix the `--sdr` launch at 1326 px should abort the helper with "IOSurface bytesPerRow (5304) must be
aligned to 16 bytes", as it did on the Air; if it does not, write down what it did instead.

If the plate still does not open after the merge, 13-native-6b-27 is open again: send the report's
`errors` and the helper's lines with the reading. A `resizes` above 1 with errors beside it while
the window is dragged is 13-native-6b-27c, not this.
