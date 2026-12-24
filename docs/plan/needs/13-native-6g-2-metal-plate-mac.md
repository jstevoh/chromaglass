# 13-native-6g-2: the Mac checks that launch the app, run with the plate drawn by Metal
Need: mac
Mac: mbp
Item: 13-native-6g-2
Run: CG_METAL_PLATE=1 npm run macshell
Waits: every launch line of macshell green with CG_METAL_PLATE=1, and a list of the lines that read the page's canvas (they read nothing when Metal draws)
Added: 2026-12-23

Each line that reads the page's canvas moves to the helper's report (the frame counts and the
plate's pixels the helper already writes) in the PR that follows the run. Run it under maclock.
