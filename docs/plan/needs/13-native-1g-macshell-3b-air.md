# 13-native-1g: does the Metal projector draw the size it was asked
Need: mac
Mac: air
Item: 13-native-1g
Run: npm run macshell
Run: npm run macshell -- --no-build
Run: npm run macshell -- --no-build
Run: npm run macshell -- --no-build
Waits: nothing held; 13-native-1g's cause (the governor's resolution steps taken as the wall's size)
Added: 2026-12-17

On 2026-12-05 part 3b asked 1280x720 into a 1920x1080 wall and drew 960x540, 640x360, 960x540 and
640x360 in four runs. Four runs again, the first with a build and three without, so the sizes
the show drew are four readings of one build; read part 3b's `asked` and `drew` lines in each log.
If the sizes now match what was asked, say so in the log entry and close 13-native-1g; if they
still step, that is the evidence the governor's steps are being read as the wall's size.
