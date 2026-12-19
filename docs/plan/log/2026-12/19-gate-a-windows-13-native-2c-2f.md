# 13-native-2c, 2f: the wall through a minimised show, and a notched laptop's full screen read as filled

Ships: 13-native-2f

Gate A rows 3 and 21 (PLAN 54n-A), the windows batch.

**Row 21, 13-native-2f.** On a panel with a notch, macOS's full screen stops below the camera
(1470×923 on a 1470×956 panel). The laptop's chip (`readWindowFullscreen` in useCastSession)
already allowed it, through a frameless test, but the wall's "Make it full screen" hint in
CastDisplay kept its own height-only copy, so on a notched laptop the hint stayed up over a
filled wall. The rule now lives once, in `src/lib/windowFill.ts` (`fillsScreen`,
`measureWindow`, `windowFills`), and both readers call it. `npm run macshell`'s core asks it of
eight made-up windows on a notched panel (the notched full screen in the app and in a browser,
zoomed, dragged to the screen's size, borderless, frameless but narrow, document fullscreen, a
plain projector) and greps that both readers call `windowFills(…, isDesktopApp())`: 8 cases ok.
With the frameless branch taken out (the old height-only rule) the line goes red on the notched
case, "read false, wanted true". The app's part adds the real thing: a cast wall put in macOS's
full screen through `fillProjector`, its hint reading a framed window as not filled before and
the full-screen one as filled after (the wall's debug report now carries `filled`).

**Row 3, 13-native-2c.** The app's part of `npm run macshell` now opens a real cast (a
`?cast=true&debug` wall the show paints), reads its frame count and a 16×16 picture of its
canvas for 2 s with the show in front and 3 s with it minimised, and judges the wall carrying on:
at least 10 paints a second and a third of the rate seen before, still linked, its picture read,
lit above black and moving in both spans, and the show really down while it is judged (its page
hidden, or its own frames under 5 a second: the app's minimise answers true even where macOS
refused it). On a panel without a notch the 2f reading is a note, not a check, and the app's
window must be the wall (its frame the wall's size). Proven on made answers: a show that was
not minimised, a black wall, an unread picture, a stalled wall, another projector and a
height-only hint are each red. Not yet run on a Mac: the reading is owed (needs file below). If the
wall stops with the show, the fix is the item's own (the projector's own frames,
LiquidVisualizer's `askFrame`), not the bar.

The guarded question's time limit in `scripts/macshell.mjs` goes from 150 s to 180 s for the
cast's waits, about 20 s.

## Notes
- **13-native-2c**: the check is written (`judgeWindows`, "minimised with a cast open: the wall
  carries on …"); it stays open until a Mac run of `npm run macshell` reads it ok
  (docs/plan/needs/13-native-2c-mac.md).
- **13-native-2f**: the app's line, "\"Make it full screen\" on the wall: macOS's full screen
  below a notch, the wall's hint reads it as filled", is owed on a notched Mac
  (docs/plan/needs/13-native-2f-mac.md); the rule itself is proven in the core.
- **54n-A**: rows 3 and 21 now have their checks written; row 3 waits on the Mac reading.
