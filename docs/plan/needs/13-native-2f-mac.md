# 13-native-2f: "Make it full screen" on the wall, read as filled
Need: mac
Mac: mbp
Item: 13-native-2f
Run: npm run macshell
Waits: the line "\"Make it full screen\" on the wall: macOS's full screen below a notch, the wall's hint reads it as filled (13-native-2f)", Gate A row 21
Added: 2026-12-19

The Air has the notch the item was measured on. On a panel without one the line is only a note
(the old height-only rule reads the same there), so this reading needs a notched Mac. The rule itself is
proven in the core's "filled, as the laptop's chip and the wall's hint both read it" line.

2026-12-21, the Air at `5a4c720df` (show on an external 4K screen, the built-in panel mirrored): the line read `NOT held`: the Air's built-in panel was mirrored to an external 4K screen, so macshell drew on a 1920x1080 screen with no notch (plain read filled false, filled read true, "no notch on this panel"). Needs the show on the Air's own notched panel, external screen unplugged.

2026-12-22 run (the night of 12-21), the Air at `801eea047`, under maclock: `npm run macshell` 288 of 293, exit 1, and the asked line passed: with one screen "Make it full screen" went into macOS's full screen (fullScreen true, 1920x1080) and the laptop chip and the wall's hint both read filled (`windowFill.ts`, 9 cases ok). The screen was 1920x1080, which has no notch, so this is not the reading this need asks for. The Air runs with its lid closed, so its own notched panel is not there to read: moved from `Mac: air` to `Mac: mbp`.

Reading 2026-12-23 on the MacBook Pro at `fda70ed91` (plan log `docs/plan/log/2026-12/23-mbp-readings.md`), lock screen up for part 1, so a smoke test for anything paced by the screen: macshell 288 of 296 at 10:57 PT with the lock screen up; the full-screen line needs the screen on and an eye on it.

Reading 2026-12-23 night on the MacBook Pro at `3ca62bb` (plan log `docs/plan/log/2026-12/24-mbp-readings.md`), screen on and the app's window in front: the hint reads right on the notched screen (filled false plain at 480x242; filled true at 1512x948, below the notch), but the line FAILs on "the app's window is not the wall" (covers false).
