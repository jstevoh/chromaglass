# 13-native-6g-2: the Mac checks that launch the app, run with the plate drawn by Metal
Need: mac
Mac: mbp
Item: 13-native-6g-2
Run: CG_METAL_PLATE=1 npm run macshell
Waits: every launch line of macshell green with CG_METAL_PLATE=1, and a list of the lines that read the page's canvas (they read nothing when Metal draws)
Added: 2026-12-23

Each line that reads the page's canvas moves to the helper's report (the frame counts and the
plate's pixels the helper already writes) in the PR that follows the run. Run it under maclock.

Reading 2026-12-23 night on the MacBook Pro at `3ca62bb` (plan log `docs/plan/log/2026-12/24-mbp-readings.md`), screen on and the app's window in front: `CG_METAL_PLATE=1` macshell 317 of 323, the same 6 FAILs as without it, but the page-canvas lines still read lit (lit plate brightest 234, lit wall 226, the stream, the take), so this does not show Metal drawing in macshell's launches; macshell sets no `CG_DAWN_NODE`.
