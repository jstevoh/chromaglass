# 13-native-6b-14: the Metal plate under the page canvas

Ships: 13-native-6b-14

The Metal week's critical path (13-native-6c, the wall, and 13-native-6, the switch, both
start here). Until now the debug Mac app's Dawn plate drew in a square window of its own beside
the show. Now, started `--dawn-plate … --from-page --under-page`, its CAMetalLayer sits under a
transparent WKWebView, framed to the page canvas's box: the page's worker posts that box
(`{type:'rect'}`, crossing to the app by `MAC_APP_WORDS` in `src/engine/macWire.ts`) after the
open and on every resize, the app parses it in the core (`PlatePlace.swift`, CSS px as points,
pixels by the window's backing scale), holds the helper's open until the first box arrives so
the surfaces are the canvas's size from the first frame, and remakes them on a move that no
longer fits, telling the helper `{"resize":{width,height,dpr,surfaces}}`. The helper (`scripts/dawnplate-host.mjs`,
`dawnplate-app.ts` `installFrames`) re-sizes the engine's frames on that and answers `resized`.
The page keeps its canvas transparent (a document-start script), so the plate shows through it.

View → Plate Drawn by Metal (13-native-6's switch) is in a repo debug build only, off by
default, kept in the defaults and read at the next launch; the helper is not packed, so the
packed app cannot offer it yet. Check runs (`--check-eval`, `--dawn-plate`) never take the
stored choice.

Checks: `npm run enginehelper -- --size-only` (a 320×200 box at scale 1.5 opens 480×300
surfaces and turns to 200×320, 300×480, the read frame following; a helper that ignores the
resize fails it), `npm run macshell`'s three `place` lines (`cgshell-probe underpage`: CSS box to
frame and pixels, a fractional scale, a missing field refused), `npm run enginewire` (the
Mac app keeps `rect`; the worker's other words unchanged). The MacBook Pro reading of the
layer's frame against the canvas after a resize and a desk toggle, and the hands landing, is
`docs/plan/needs/13-native-6b-14-mbp.md`. No phone change: this is the Mac app alone.

## Found
- **13-native-6b-14b** (S, open): a move to a screen of another backing scale re-sizes only the
  drawable; the helper's engine keeps the old dpr until the canvas's box changes.
- **13-native-6b-14c** (S, open): page zoom other than 1 breaks "a CSS px is a point"; the box
  needs `devicePixelRatio / backingScale` folded in, or zoom held at 1 while Metal draws.
- **13-native-6b-14d** (M, open): pack the Dawn helper and dawn.node in the signed app, so View →
  Plate Drawn by Metal reaches the packed build the soak and the owner's set use.
- **13-native-6b-14e** (S, open): with the switch on, a helper that fails to open shows the
  debug app's fail dialog; it should fall back to the page's own plate.
- **13-native-6b-14f** (S, open): a resize during a Record take (13-native-9) remakes the
  surfaces under a recorder made at the old size, and the held indices point at the old set;
  end the take, or refuse the resize, before `makeSurfaces`. Unreachable until 6g lets the page
  record with Metal on.

## Notes
- **13-native-6**: the switch exists (debug, next launch); 6g makes it the default.
- **13-native-6b-16**: `npm run enginehelper` on software Vulkan still fails one line in about
  half the runs; the new size run goes first and reads no timing.
