# 44l-1c: Assistant Control picked in the native app's real Show menu
Need: mac
Mac: any
Item: 44l-1c
Run: npm run macshell
Waits: the host pick lines "the Show menu matches Electron's, item for item" (with assistant-menu and its four radios) and "an assistant mode picked in the menu goes through the show server and is the one ticked, and Off puts it back"
Added: 2026-12-19

None of the Swift in this change builds in the cloud; the logic shard's `npm run macshell --
--core` builds and runs the core and the probe on Linux CI. Any AppKit build error in
`ShowHost.swift` (`setAssistant`) is this PR's. The pick leaves the mode at Off.
