# 13-native-6b-6: the app's engine in the Mac helper, on Metal
Need: mac
Mac: mbp
Item: 13-native-6b-6
Run: npm run enginehelper
Waits: all twelve runs read on Metal (the app's own engine and frame loop in the helper), not only Mesa's software Vulkan; the lamp's frames-to-whole-display number on Metal
Added: 2026-12-17

The cloud reads every line ok at 256² on software Vulkan (12 runs, 126 s). Metal's rounding
and frame pacing are what the helper meets in the app; a red line's numbers go in the log of
the PR that fixes it. Green here unblocks 13-native-6b-8 (delete 6b-5's step).
