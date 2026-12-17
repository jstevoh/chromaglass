# 13-native-6b-7: the Mac app's page plays its plate on the Dawn helper

Ships: 13-native-6b-7

Until this PR only `npm run enginehelper` sent the Mac helper's engine lane its `open`: the app
drove 6a's frame lane alone. Now a debug build started `--dawn-plate <results.json> --from-page`
injects a door into its page (`mac/.../Resources/engine.js`, `window.__cgMacEngine`), and the
page's worker plate (`plateWorker.ts`) finds it and plays through it instead of a web worker
(`plateMac.ts`, `macThread`). Each message the page would post its worker goes through
`wireOf` (`src/engine/macWire.ts`): it crosses as one JSON line, or stays on the page with a
reason said once a type. The worker's `open` crosses as the engine's `OpenMsg` alone; the app
(`DawnPlate.fromPage`) fills its target with the helper's surfaces at the plate's size and
opens the engine lane with the page's own settings and desk. Lines that come before the
helper's `ready` wait (up to a thousand), then go in order. The helper's typed lines (`ready`,
`shot`, `status`, `fault`, ...) go back to the page through `__cgNativeEngine`, so the page's
reads and faults are the worker's. The worker's own `cover`, `tilt` and `retry` cross and the
helper sends them to its app past the engine's reader (`MAC_WORKER_WORDS`).

In page mode the app's own report stays open: it writes the results every `seconds` and ends
only with the helper, so the page plays for as long as it is open. No phone version: this is a
debug build's plumbing on the Mac, and the web and the phone have no door, so their plates are
as they were.

`npm run enginewire` 98/98 (was 64): every one of the 28 types the page can send its worker
has an example and a verdict (18 cross, 10 stay), every crossing line is the message it was,
the open is the engine's open alone (control: the worker's whole open fails it), the page
thread over a fake door, engine.js in a stand-in window end to end with the page's door
finder (control: no door on the web's address), and the Swift pieces naming each other (read,
not built: no Swift toolchain in a cloud session).

## Found
- **13-native-6b-13** (S, open, with 13-native-6b): the page plate opens again when it is
  rebuilt (a reload, a GPU-loss retry that remounts); the helper takes one `open` a run, so
  the app refuses a second with a `fault` the page logs. Let the helper close its engine and
  open a new one on the same surfaces.
- **13-native-6b-14** (S, open): in page mode the Dawn window is its own square window beside
  the page's (blank) canvas; the page's pointer samples are the page canvas's box, not the
  helper's square. Put the helper's surfaces where the page's canvas is (the IOSurface under
  the web view, 13-native-6c's wall) so the hands land where they are drawn.
- **13-native-6b-15** (S, open): the ear crosses as `ear` messages at sixty a second, not the
  worklet's port (a port cannot cross); measure what the hop costs against the worker's port
  (with 13-native-6b-2's hop timing).

## Notes
- **13-native-6b-3**: films, pours and bitmap pictures stay on the page in page mode (said once
  a type in the console) until they cross as IOSurfaces.
- **13-native-6b-2**: the page's lines now reach the engine lane through the app; the hop's
  timing on the MacBook Pro is still owed (see this PR's needs file).
