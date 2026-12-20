# 13-native-4d-2: the licence door and libndi on a real packed app
Need: mac
Mac: mbp
Item: 13-native-4d-2
Run: the native job's log in a release run of `desktop.yml` (it fetches NDI, packs with the Developer ID and the one-time check key, and runs `node scripts/macpack.mjs --check` with `DESKTOP_CHECK_PRIVATE_KEY_FILE`); by hand on the MacBook Pro, `node desktop/fetch-ndi.mjs && node scripts/macpack.mjs --identity "Developer ID Application: …"` with `CHROMAGLASS_BUILD_CHECK_KEY` set to a fresh pair's public half, then `--check "mac/release/ChromaGlass Native.app"` with `DESKTOP_CHECK_PRIVATE_KEY_FILE` naming its private half
Waits: the `libndi` lines (packed, signed, arm64 with its symbols, loaded on the packed Node); the `licence door` lines (forgery works on the bare Node, the opened app answers Free, refuses the forged key, no hook mark, drops named); `copied out of its bundle` (says it found no show, no port of its listened); then, by hand, the packed app opened with Wi-Fi off and Console filtered to its process: the page's own lines must show no fetch to licence or sign-in servers once the door has said Free
Added: 2026-12-19

A pull request's native job packs ad hoc and has no Developer ID, so library validation is not
tried there; this run on a signed pack (a release run, or `--identity` by hand) is the one that
shows libndi of the app's own team loading under it. Without `DESKTOP_CHECK_PRIVATE_KEY_FILE` the
positive control (a key signed with the check key unlocks Pro) is skipped with a note; the release
job passes it. If `copied out of its bundle` says "macOS may not run it loose", the binary was
refused before it logged: that is a finding about macOS, not a pass.
