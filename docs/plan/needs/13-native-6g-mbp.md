# 13-native-6g: the Metal plate by default, read on the MacBook Pro
Need: mac
Mac: mbp
Item: 13-native-6g
Run: `swift build` in mac/ and `npm run macshell` (its core lines need only Swift), then on a fresh scratch data folder (`CHROMAGLASS_USER_DATA=<folder>`, under maclock) first quit a plain launch ten times with the plate up (the menu, and Ctrl-C), reading `<folder>/show.json` after each; then, on a second fresh folder, launch plain, with `CG_METAL_PLATE=0`, and plain again after `CG_DAWN_NODE=/nowhere` made one launch's helper fail, reading show.json after each. The ten quits come first and on their own folder: after the `/nowhere` launch the build is refused and no later launch runs the helper
Waits: the build compiles `PlateUnderPage.swift` and `AppDelegate.swift` (the PR's native job should have said so first); `npm run macshell` green with the 18 plate lines; the plain launch draws the plate by Metal with nothing ticked by hand, the View item ticked, and no `plateByMetal` in show.json; `CG_METAL_PLATE=0` plays the page's plate and writes nothing; the failed launch plays the page's plate, show.json gains `"refusedBy"` naming that build, the item is unticked, and the next plain launch of the same binary plays the page's plate; after a rebuild (a new binary) the plate is Metal's again; unticking and ticking the item writes `"word"` and clears the refusal; ten quits (the menu, and Ctrl-C in the terminal) leave no `"refusedBy"` behind
Added: 2026-12-19

The rule was written and run in the cloud (183 of 183 core lines with a Swift toolchain); what
the cloud cannot see is the app reading it: that the launch's data folder is the one handed
over, that the item's tick follows, and that a helper let go at quit is not taken for one
that failed (a helper that ends with a status other than 0 while the app is still up is
refused; if a quit ever does that, every launch after a quit would play the page's plate, so
the ten quits are the reading that matters most).

Before the first release that carries the helper (13-native-6b-14h: cmake, ninja and go on the
release Mac), the same on the packed app: `node scripts/macpack.mjs --check` should pass as it
does today (its launch is a check launch and plays the page's plate), and the installed app
should open on the Metal plate with nothing ticked. If either reading fails and a release is
due, `PlateChoice.onByDefault` set to false is the whole way back.
