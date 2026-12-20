# 39e, 13-native-4d-1: the native app says why it stopped, and its packed lines

Ships: 39e, 13-native-4d-1

Rows 32 and 6 of the Gate A list (PLAN 54n-A), and 54n's item 6 ("39e and 13-exit restated for
the Mac app"). Before this PR the native app wrote nothing of its own: its messages went to
NSLog only, so a show that stopped left no reason behind, a feedback note from it carried only
the page's black box, and its packed check covered the bundle, the signature, Node and the site
served, not "version", "icon", "no debugger", "entitlements" or "network off".

**Row 32, the log says why (39e, 13-exit for the native app).** A host log,
`~/Library/Logs/ChromaGlass Native/host.log` (`HostLog.swift`, `AppLog.swift`): the app's start
with its version, macOS and pid; why it quit (the Quit item, an update's relaunch, a log-out or
shutdown, SIGTERM); a crash by its signal's name, written by the handler before the app dies of it
so macOS still writes its own report; an uncaught exception; and the show and live helpers' last
stderr lines (the show key written `[show key]`) and why each stopped (its signal or exit code,
and a helper that gave up). It rolls to `host.log.1` past 1 MB. The bridge's new `hostLog`
answers the last 40 lines with the home folder written `~`, and a feedback note carries them only
with its logs tick, scrubbed as the page's log is (`src/lib/feedback.ts`, `feedbackScrub.ts`);
Electron's preload answers null (fixes-only from 12-19). `npm run macshell -- --core`: 166 lines
all ok on Linux, nine of them new: the helper killed by signal, stderr with the key
out, exit codes and the give-up, a crash by name, SIGTERM, the roll, and the note's `~`.
`npm run feedback-worker`: 35 before, 36 after (the host lines ride only with logs, scrubbed).

**Row 6, the packed app (13-native-4d-1).** `node scripts/macpack.mjs --check` now also proves on
the packed native app: the page's version meta equals the bundle's short version; the icon is
`AppIcon.icns`, byte for byte the Electron app's; no debugger door (no `setInspectable:` in the
release binary, no get-task-allow); the entitlements granted equal `mac/packaging/app.entitlements`
with none of the four that weaken the hardened runtime; network off (under a sandbox profile that
denies every outbound address but localhost, the packed Node that reaches chromaglass.art without
it cannot reach it under it, and the app opened under that profile serves its own frozen site);
and its own log (start with its version, and "quit the app was sent SIGTERM" as its last start,
quit or crash line, exit 0). These run in the native job on macOS 26 for every PR that touches
`mac/`. The version line bites only on a release run: on any other run the job's version is
package.json's, which is also what the page falls back to, so there it cannot fail.

## Found
- **13-native-4d-1** (S, shipped here): the packed native app's version, icon, no debugger,
  entitlements, network off and host-log lines in `macpack.mjs --check`.
- **13-native-4d-2** (S, open): the rest of 13-native-4d, the licence door tried on the real
  packed app (a forged key, a binary copied out of its bundle) and the page's own lines under
  WebKit with the network off (a page that reaches out, not only the helper).

## Notes
- **13-exit**: the native app now writes why it quit or crashed (39e above); the Electron half
  stays as it is, fixes-only. The first-launch exit on /Applications was never seen again.
