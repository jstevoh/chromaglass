# 13-native-4d-2: the packed app with Wi-Fi off asks no licence or sign-in server
Need: mac
Mac: mbp
Item: 13-native-4d-2
Run: by hand on the MacBook Pro, the released ChromaGlass Native.app opened with Wi-Fi off and Console filtered to its process
Waits: the page's own lines must show no fetch to licence or sign-in servers once the door has said Free
Added: 2026-12-21

What is left of the 13-native-4d-2 need after release run 50870057499 answered every line
`macpack --check` takes (log 21-native-4d-2-answer). The check's "network off" line proves the
profile the app opens in refuses a connection (EPERM); this one is the page's own side, that it
does not try one once the door has said Free, which only a person watching Console sees.

Reading 2026-12-22 at `4506f10` (screen on and display awake all night, checked before each run; plan log `docs/plan/log/2026-12/22-mbp-readings.md`): not taken: it needs a hand at the Mac (a controller, a click, credentials or an installed signed app).
