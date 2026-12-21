# 13-native-2f: "Make it full screen" on the wall, read as filled
Need: mac
Mac: air
Item: 13-native-2f
Run: npm run macshell
Waits: the line "\"Make it full screen\" on the wall: macOS's full screen below a notch, the wall's hint reads it as filled (13-native-2f)", Gate A row 21
Added: 2026-12-19

The Air has the notch the item was measured on. On a panel without one the line is only a note
(the old height-only rule reads the same there), so this reading needs a notched Mac. The rule itself is
proven in the core's "filled, as the laptop's chip and the wall's hint both read it" line.

2026-12-21, the Air at `5a4c720df` (show on an external 4K screen, the built-in panel mirrored): the line read `NOT held`: the Air's built-in panel was mirrored to an external 4K screen, so macshell drew on a 1920x1080 screen with no notch (plain read filled false, filled read true, "no notch on this panel"). Needs the show on the Air's own notched panel, external screen unplugged.
