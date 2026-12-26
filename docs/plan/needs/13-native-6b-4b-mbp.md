# 13-native-6b-4b: a trackpad press's hop on the MacBook Pro
Need: mac
Mac: mbp
Item: 13-native-6b-4b
Run: `swift build` in mac/, then launch the debug app with `--dawn-plate <out.json> --from-page --seconds 30` with the screen unlocked; press and drag on the plate with the trackpad for the last 20 s, two quick clicks among them (with 13-native-6b-2's reading, which needs the same launch and a hand at the Mac)
Waits: the report's `lane.fingers` with no finger on the screen (claimed ≥ 1, sent > 0, dropped > 0; `swiftHop` median and p95 below `pageHop`'s, ms); the stroke under the cursor on the plate and no line between the two clicks
Added: 2026-12-25
