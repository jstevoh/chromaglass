# Lane C of the native move: the projector's choice kept in show.json, one build name per commit, a Privacy pane button, ambient TV's caps on the native app, and the desktop lines read against the native proof

Ships: 13-native-6g-3, 13-native-6g-4, 13-native-3a-3, 54n-12, 54n-11b

The owner asked on 2026-12-23 to move everything into the native app now. This is lane C of that
move (the projector and the Mac checks). What a cloud session can build and prove is here; what
needs a Mac waits in docs/plan/needs/ (below).

**6g-3, View > Projector Drawn by Metal kept in show.json.** The choice lived in UserDefaults,
which a check's own data folder (`CHROMAGLASS_USER_DATA`) does not reach, so a check run on the
owner's Mac would read and write the owner's real choice. `ProjectorChoice.swift` (the core,
Foundation only, builds on Linux) keeps it as `projectorByMetal` in show.json beside the show's
other choices, off by default, `CG_METAL_PROJECTOR=1|0` forcing it for a run, and the old
UserDefaults key adopted once, only when no check folder is set. `cgshell-probe projectorchoice`
drives it for the 11 `projector:` lines of `npm run macshell -- --core`
(`scripts/macshell-projector.mjs`): off by default, kept across a restart, the environment wins
and is never written, the old key adopted once and never over a written choice, a wrong shape
read as off.

**6g-4, can one build name be two builds?** No. desktop.yml names a native build by the run
number, which GitHub never repeats, and its release step refuses a tag `native-v$VERSION` that
was already released. One `macshell` line now reads both from the workflow, so a change that let
a name repeat goes red.

**13-native-3a-3, a button that opens the Privacy pane.** The silent note under the Sound panel
(`SystemSoundNote`, the desk's and the phone's) gained "Open Screen & System Audio Recording",
shown only when the app can open it (`systemAudioSettingsOpener()`, the bridge's
`openSystemAudioSettings`; `ShowHost` opens `x-apple.systempreferences:…Privacy_ScreenCapture`
and answers whether macOS took it). A browser and Electron show no button. `npm run systemheard`
reads the button on a laptop and a phone, its absence where no opener exists, and the wire from
the bridge to ShowHost; `macshell`'s list of calls the bridge must make covers it.

**54n-12, Ambient TV's caps in the native app.** `scripts/macshell-ambient.mjs`: the app's own
menu item is picked through the check-menu door, then the page is offered 120 frames in a second
and must step at 30, draw at most 65 and skip at least 45, hold the governor's opening rung, show
the item ticked, and be back at 60 with the item clear when picked again. The bar is
`npm run desktop`'s Electron line, kept the same so the two hosts are judged alike. The bar is
proven in the cloud on known answers (it passes desktop.mjs's passing reading and refuses 18
readings with one piece missing each) and on a stand-in page with and without the cap; the
reading itself is a Mac line, run in macshell's part 3 before the gate closes the show.

**54n-11b, the 58 `desktop` lines against the native proof** (`npm run gatelist`: 58 lines under
24 names, 24 proofs in 5 files). Answered fully: system sound (macshell-host), NDI
(macshell-ndi, macpack-ndi), opens, the show server relay, the rig's OSC, the lit plate, live,
the windows, ambient (this PR), quits (macshell-gate). Answered in `macpack --check` (run by
desktop.yml, not macshell): the version, the icon, no debugger, the entitlements. The gaps are
under Found.

## Found

- **54n-11c** — OSC closed (row 15) is named in the native cell only by the rig's "OSC over the network
  changes the plate", which answers OSC, not OSC closed. Owed native lines: a new app listens on no
  port (read the port, not only show.json), a real menu pick opens and closes the socket on
  127.0.0.1 and on 0.0.0.0 without a restart, the menu-written choice survives a relaunch.
- **54n-11d** — the assistant's OSC-in choice follows the menu, the network is not kept, Syphon says so
  (desktop.mjs ~1317): no native line at all; only Electron's main.js calls setAppOutputs.
- **54n-11e** — network off (row 6): "nothing the pages asked for came from outside" has no native line,
  and the refused list is never read.
- **54n-11f** — windows (row 20): one screen means no projector window, no pointer on the wall, and the
  projector chip with its button and its X have no native line; the bundle's window code is read
  from source, not the built app; the made-up display is filled, not read.
- **54n-11g** — a minimised show is not throttled (rows 2/3): the native line covers a covered window only.
- **54n-11h** — a crash in the show server (row 32): the native app logs it and dies, Electron logs and
  keeps serving. Decide which is wanted, then a line for it.
- **54n-11i** — licence (row 5): the native proof is server-level only; no page door, no read of the plate
  refused without a licence, no window-forward read.
- **54n-11j** — NDI (row 23) is proven against a stand-in receiver, not a real one.
- **54n-11k** — workers (row 38) have no native line.

## Notes

- **54n-11b** — Updates (desktop.mjs ~926) are proven natively on scripted states, not a real feed:
  partial. Syphon (4 lines) and the Electron Metal wall (2 lines) are off the list by design.
- **13-native-6g-2** — Running the CG_METAL_PLATE=1 launches and moving the canvas-reading lines
  to the helper's report needs the Mac: docs/plan/needs/13-native-6g-2-metal-plate-mac.md.
- **13-native-6b-14k** — A projector open while the page reloads is a Mac reading:
  docs/plan/needs/13-native-6b-14k-mac.md.
- **13-native-6b-14j** — Its follow-ups 14m (Preview alone drops the helper, Swift) and 14n (the app
  drops its 8 s note) wait on PR 1882, another thread's: docs/plan/needs/13-native-6b-14mn.md.
- **54n-12** — The ambient line, the projector core lines and the Privacy wire read on a Mac in
  docs/plan/needs/13-native-lane-c-macshell.md.
